package com.pocketwise.app

import android.app.ActivityManager
import android.content.ComponentCallbacks2
import android.content.Context
import android.content.res.Configuration
import android.os.Build
import android.os.StatFs
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Contents
import com.google.ai.edge.litertlm.Conversation
import com.google.ai.edge.litertlm.ConversationConfig
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import com.google.ai.edge.litertlm.LogSeverity
import com.google.ai.edge.litertlm.Message
import com.google.ai.edge.litertlm.MessageCallback
import com.google.ai.edge.litertlm.SamplerConfig
import java.io.BufferedInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

/**
 * Native Capacitor plugin bridging PocketWise Play's React UI to Google's LiteRT-LM Android SDK.
 *
 * Security & Reliability Guarantees:
 * - Model files are stored exclusively in app-private storage (context.filesDir/pip_models).
 * - Downloads are voluntary, HTTPS-only against an explicit Hugging Face litert-community allowlist,
 *   support resume on interruption, cancellation, and SHA-256 integrity verification.
 * - Model loading & token streaming execute on dedicated background threads, never the UI thread.
 * - Supports cancellation, timeouts, and safe memory reclamation on Android lifecycle/low-memory events.
 */
@CapacitorPlugin(name = "PipLocalLlm")
class PipLocalLlmPlugin : Plugin() {

    private val inferenceExecutor = Executors.newSingleThreadExecutor()
    private val downloadExecutor = Executors.newSingleThreadExecutor()
    private val timeoutScheduler = Executors.newSingleThreadScheduledExecutor()

    private val engineLock = Any()
    private var activeEngine: Engine? = null
    private var activeConversation: Conversation? = null
    private var activeModelId: String? = null
    private var activeBackendName: String = "CPU"
    private var currentSystemPrompt: String = ""

    private val activeRequestId = AtomicReference<String?>(null)
    private val activeTimeoutFuture = AtomicReference<ScheduledFuture<*>?>(null)
    private val activeDownloadFlags = ConcurrentHashMap<String, AtomicBoolean>()
    private val activeDownloadConnections = ConcurrentHashMap<String, HttpURLConnection>()

    private val memoryCallbacks = object : ComponentCallbacks2 {
        override fun onConfigurationChanged(newConfig: Configuration) {}

        @Deprecated("Deprecated in Java")
        override fun onLowMemory() {
            releaseNativeResourcesAsync("LOW_MEMORY")
        }

        override fun onTrimMemory(level: Int) {
            if (level >= ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL ||
                level >= ComponentCallbacks2.TRIM_MEMORY_BACKGROUND
            ) {
                releaseNativeResourcesAsync("TRIM_MEMORY_$level")
            }
        }
    }

    override fun load() {
        super.load()
        try {
            Engine.setNativeMinLogSeverity(LogSeverity.ERROR)
        } catch (_: Throwable) {
            // Non-fatal if native library loads lazily on initialize()
        }
        context?.applicationContext?.registerComponentCallbacks(memoryCallbacks)
    }

    override fun handleOnDestroy() {
        try {
            context?.applicationContext?.unregisterComponentCallbacks(memoryCallbacks)
        } catch (_: Throwable) {
        }
        for (flag in activeDownloadFlags.values) {
            flag.set(true)
        }
        for (conn in activeDownloadConnections.values) {
            try {
                conn.disconnect()
            } catch (_: Throwable) {
            }
        }
        releaseNativeResourcesSync()
        timeoutScheduler.shutdownNow()
        downloadExecutor.shutdownNow()
        inferenceExecutor.shutdownNow()
        super.handleOnDestroy()
    }

    private fun modelsDir(): File {
        val dir = File(context.filesDir, "pip_models")
        if (!dir.exists()) {
            dir.mkdirs()
        }
        return dir
    }

    private fun cacheDir(): File {
        val dir = File(context.cacheDir, "pip_litert_cache")
        if (!dir.exists()) {
            dir.mkdirs()
        }
        return dir
    }

    private fun sanitizeFileName(raw: String?): String? {
        if (raw.isNullOrBlank()) return null
        val cleaned = raw.trim()
        if (cleaned.contains("/") || cleaned.contains("\\") || cleaned.contains("..")) {
            return null
        }
        if (!cleaned.matches(Regex("^[A-Za-z0-9._-]+\\.litertlm$"))) {
            return null
        }
        return cleaned
    }

    private fun isAllowedDownloadUrl(rawUrl: String): Boolean {
        return rawUrl.startsWith("https://huggingface.co/litert-community/") &&
            rawUrl.endsWith(".litertlm")
    }

    @PluginMethod
    fun getDeviceCapabilities(call: PluginCall) {
        try {
            val am = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
            val memInfo = ActivityManager.MemoryInfo()
            am.getMemoryInfo(memInfo)

            val totalRamMb = memInfo.totalMem / (1024L * 1024L)
            val availableRamMb = memInfo.availMem / (1024L * 1024L)

            val stat = StatFs(modelsDir().absolutePath)
            val availableStorageMb = (stat.availableBlocksLong * stat.blockSizeLong) / (1024L * 1024L)

            val abis = Build.SUPPORTED_ABIS ?: emptyArray()
            val is64BitArm = abis.any { it.equals("arm64-v8a", ignoreCase = true) }
            val sdkInt = Build.VERSION.SDK_INT

            val supported = is64BitArm && sdkInt >= 26 && totalRamMb >= 3500L
            val recommendedTier = when {
                !supported -> "unsupported"
                totalRamMb >= 7500L -> "full"
                totalRamMb >= 5500L -> "balanced"
                else -> "compact"
            }

            val abiArray = JSArray()
            for (abi in abis) {
                abiArray.put(abi)
            }

            val result = JSObject()
            result.put("totalRamMb", totalRamMb)
            result.put("availableRamMb", availableRamMb)
            result.put("lowMemory", memInfo.lowMemory)
            result.put("availableStorageMb", availableStorageMb)
            result.put("supportedAbis", abiArray)
            result.put("is64BitArm", is64BitArm)
            result.put("sdkInt", sdkInt)
            result.put("supported", supported)
            result.put("recommendedTier", recommendedTier)
            call.resolve(result)
        } catch (e: Exception) {
            call.reject("CAPABILITY_CHECK_FAILED: ${e.message}")
        }
    }

    @PluginMethod
    fun getModelStatus(call: PluginCall) {
        val modelId = call.getString("modelId") ?: ""
        val fileName = sanitizeFileName(call.getString("fileName"))
        if (fileName == null) {
            call.reject("INVALID_FILENAME")
            return
        }

        val finalFile = File(modelsDir(), fileName)
        val partFile = File(modelsDir(), "$fileName.part")
        val installed = finalFile.exists() && finalFile.length() > 0L
        val downloading = activeDownloadFlags.containsKey(modelId)

        val result = JSObject()
        result.put("modelId", modelId)
        result.put("installed", installed)
        result.put("offlineReady", installed)
        result.put("fileSizeBytes", if (installed) finalFile.length() else 0L)
        result.put("partialBytes", if (partFile.exists()) partFile.length() else 0L)
        result.put("downloading", downloading)
        synchronized(engineLock) {
            result.put("loaded", activeEngine != null && activeModelId == modelId)
            result.put("activeModelId", activeModelId ?: "")
            result.put("backend", activeBackendName)
        }
        call.resolve(result)
    }

    @PluginMethod
    fun downloadModel(call: PluginCall) {
        val modelId = call.getString("modelId") ?: ""
        val urlStr = call.getString("url") ?: ""
        val fileName = sanitizeFileName(call.getString("fileName"))
        val expectedSha256 = (call.getString("expectedSha256") ?: "").trim().lowercase()
        val expectedSizeBytes = call.getLong("expectedSizeBytes") ?: 0L

        if (modelId.isBlank() || fileName == null) {
            call.reject("INVALID_ARGUMENTS: Valid modelId and .litertlm fileName are required.")
            return
        }
        if (!isAllowedDownloadUrl(urlStr)) {
            call.reject("DISALLOWED_URL: Only official HTTPS litert-community .litertlm URLs are permitted.")
            return
        }
        if (activeDownloadFlags.containsKey(modelId)) {
            call.reject("DOWNLOAD_IN_PROGRESS: This model is already downloading.")
            return
        }

        // Verify sufficient free storage before starting download (+ 512 MB safety buffer)
        val stat = StatFs(modelsDir().absolutePath)
        val freeBytes = stat.availableBlocksLong * stat.blockSizeLong
        val partFile = File(modelsDir(), "$fileName.part")
        val alreadyDownloaded = if (partFile.exists()) partFile.length() else 0L
        val remainingNeeded = (expectedSizeBytes - alreadyDownloaded).coerceAtLeast(0L) + (512L * 1024L * 1024L)
        if (expectedSizeBytes > 0L && freeBytes < remainingNeeded) {
            call.reject("INSUFFICIENT_STORAGE: Not enough free device storage for this model.")
            return
        }

        val cancelFlag = AtomicBoolean(false)
        activeDownloadFlags[modelId] = cancelFlag

        // Resolve immediately so JS receives progress via downloadProgress events
        val started = JSObject()
        started.put("started", true)
        started.put("modelId", modelId)
        call.resolve(started)

        downloadExecutor.execute {
            val finalFile = File(modelsDir(), fileName)
            var conn: HttpURLConnection? = null
            try {
                var existingBytes = if (partFile.exists()) partFile.length() else 0L
                val connection = openRedirectSafeConnection(urlStr, existingBytes)
                conn = connection
                activeDownloadConnections[modelId] = connection

                val responseCode = connection.responseCode
                val isResume = responseCode == HttpURLConnection.HTTP_PARTIAL && existingBytes > 0L
                if (responseCode != HttpURLConnection.HTTP_OK && responseCode != HttpURLConnection.HTTP_PARTIAL) {
                    emitDownloadProgress(modelId, existingBytes, expectedSizeBytes, "error", "HTTP $responseCode from model host")
                    return@execute
                }

                if (!isResume) {
                    existingBytes = 0L
                }

                val contentLength = connection.contentLengthLong
                val totalBytes = when {
                    isResume && contentLength > 0L -> existingBytes + contentLength
                    contentLength > 0L -> contentLength
                    expectedSizeBytes > 0L -> expectedSizeBytes
                    else -> 0L
                }

                emitDownloadProgress(modelId, existingBytes, totalBytes, "downloading", null)

                val buffer = ByteArray(64 * 1024)
                var downloaded = existingBytes
                var lastEmitTime = 0L

                BufferedInputStream(connection.inputStream).use { input ->
                    FileOutputStream(partFile, isResume).use { output ->
                        while (true) {
                            if (cancelFlag.get()) {
                                emitDownloadProgress(modelId, downloaded, totalBytes, "cancelled", "Download paused or cancelled.")
                                return@execute
                            }
                            val read = input.read(buffer)
                            if (read == -1) break
                            output.write(buffer, 0, read)
                            downloaded += read

                            val now = System.currentTimeMillis()
                            if (now - lastEmitTime >= 350L || (totalBytes > 0L && downloaded >= totalBytes)) {
                                lastEmitTime = now
                                emitDownloadProgress(modelId, downloaded, totalBytes, "downloading", null)
                            }
                        }
                        output.flush()
                    }
                }

                if (cancelFlag.get()) {
                    emitDownloadProgress(modelId, downloaded, totalBytes, "cancelled", "Download cancelled.")
                    return@execute
                }

                // SHA-256 Integrity Verification
                emitDownloadProgress(modelId, downloaded, totalBytes, "verifying", null)
                if (expectedSha256.length == 64) {
                    val actualHash = computeSha256(partFile)
                    if (!actualHash.equals(expectedSha256, ignoreCase = true)) {
                        partFile.delete()
                        emitDownloadProgress(
                            modelId,
                            0L,
                            totalBytes,
                            "error",
                            "Integrity check failed (SHA-256 mismatch). Corrupted file deleted safely."
                        )
                        return@execute
                    }
                }

                if (finalFile.exists()) {
                    finalFile.delete()
                }
                if (!partFile.renameTo(finalFile)) {
                    emitDownloadProgress(modelId, downloaded, totalBytes, "error", "Could not finalize model file in private storage.")
                    return@execute
                }

                emitDownloadProgress(modelId, finalFile.length(), finalFile.length(), "completed", null)
            } catch (e: Exception) {
                if (cancelFlag.get()) {
                    val current = if (partFile.exists()) partFile.length() else 0L
                    emitDownloadProgress(modelId, current, expectedSizeBytes, "cancelled", "Download cancelled.")
                } else {
                    val current = if (partFile.exists()) partFile.length() else 0L
                    emitDownloadProgress(modelId, current, expectedSizeBytes, "error", e.message ?: "Network error during download.")
                }
            } finally {
                activeDownloadFlags.remove(modelId)
                activeDownloadConnections.remove(modelId)
                try {
                    conn?.disconnect()
                } catch (_: Throwable) {
                }
            }
        }
    }

    private fun openRedirectSafeConnection(initialUrl: String, rangeStart: Long): HttpURLConnection {
        var currentUrl = initialUrl
        var redirects = 0
        while (redirects < 6) {
            val url = URL(currentUrl)
            if (!url.protocol.equals("https", ignoreCase = true)) {
                throw SecurityException("Non-HTTPS redirect blocked.")
            }
            val conn = url.openConnection() as HttpURLConnection
            conn.instanceFollowRedirects = false
            conn.connectTimeout = 20_000
            conn.readTimeout = 30_000
            conn.setRequestProperty("User-Agent", "PocketWise-Play-Android/1.2.0")
            if (rangeStart > 0L) {
                conn.setRequestProperty("Range", "bytes=$rangeStart-")
            }
            val code = conn.responseCode
            if (code == HttpURLConnection.HTTP_MOVED_PERM ||
                code == HttpURLConnection.HTTP_MOVED_TEMP ||
                code == HttpURLConnection.HTTP_SEE_OTHER ||
                code == 307 || code == 308
            ) {
                val loc = conn.getHeaderField("Location")
                conn.disconnect()
                if (loc.isNullOrBlank()) throw IllegalStateException("Redirect without Location header.")
                currentUrl = URL(url, loc).toString()
                redirects += 1
            } else {
                return conn
            }
        }
        throw IllegalStateException("Too many HTTP redirects while downloading model.")
    }

    private fun computeSha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        val buffer = ByteArray(128 * 1024)
        FileInputStream(file).use { fis ->
            while (true) {
                val read = fis.read(buffer)
                if (read == -1) break
                digest.update(buffer, 0, read)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    private fun emitDownloadProgress(
        modelId: String,
        downloadedBytes: Long,
        totalBytes: Long,
        status: String,
        error: String?
    ) {
        val percent = if (totalBytes > 0L) {
            ((downloadedBytes.toDouble() / totalBytes.toDouble()) * 100.0).coerceIn(0.0, 100.0)
        } else {
            0.0
        }
        val payload = JSObject()
        payload.put("modelId", modelId)
        payload.put("downloadedBytes", downloadedBytes)
        payload.put("totalBytes", totalBytes)
        payload.put("percent", Math.round(percent * 10.0) / 10.0)
        payload.put("status", status)
        if (error != null) {
            payload.put("error", error)
        }
        notifyListeners("downloadProgress", payload)
    }

    @PluginMethod
    fun cancelDownload(call: PluginCall) {
        val modelId = call.getString("modelId") ?: ""
        val fileName = sanitizeFileName(call.getString("fileName"))
        val deletePartial = call.getBoolean("deletePartial", false) ?: false

        activeDownloadFlags[modelId]?.set(true)
        try {
            activeDownloadConnections[modelId]?.disconnect()
        } catch (_: Throwable) {
        }

        if (deletePartial && fileName != null) {
            downloadExecutor.execute {
                val partFile = File(modelsDir(), "$fileName.part")
                if (partFile.exists()) {
                    partFile.delete()
                }
            }
        }

        val res = JSObject()
        res.put("cancelled", true)
        call.resolve(res)
    }

    @PluginMethod
    fun deleteModel(call: PluginCall) {
        val modelId = call.getString("modelId") ?: ""
        val fileName = sanitizeFileName(call.getString("fileName"))
        if (fileName == null) {
            call.reject("INVALID_FILENAME")
            return
        }

        activeDownloadFlags[modelId]?.set(true)
        inferenceExecutor.execute {
            try {
                synchronized(engineLock) {
                    if (activeModelId == modelId) {
                        releaseNativeResourcesLocked()
                    }
                }
                val finalFile = File(modelsDir(), fileName)
                val partFile = File(modelsDir(), "$fileName.part")
                if (finalFile.exists()) finalFile.delete()
                if (partFile.exists()) partFile.delete()
                cacheDir().listFiles()?.forEach { it.deleteRecursively() }

                val res = JSObject()
                res.put("deleted", true)
                call.resolve(res)
            } catch (e: Exception) {
                call.reject("DELETE_FAILED: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun initializeModel(call: PluginCall) {
        val modelId = call.getString("modelId") ?: ""
        val fileName = sanitizeFileName(call.getString("fileName"))
        val preferredBackend = (call.getString("backend") ?: "cpu").lowercase()
        val systemPrompt = call.getString("systemPrompt") ?: ""
        val maxNumTokens = call.getInt("maxNumTokens") ?: 2048

        if (fileName == null) {
            call.reject("INVALID_FILENAME")
            return
        }

        val modelFile = File(modelsDir(), fileName)
        if (!modelFile.exists() || modelFile.length() == 0L) {
            call.reject("MODEL_NOT_INSTALLED: Download this model before initializing.")
            return
        }

        // Check memory pressure prior to native tensor allocation
        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val memInfo = ActivityManager.MemoryInfo()
        am.getMemoryInfo(memInfo)
        if (memInfo.lowMemory) {
            call.reject("INSUFFICIENT_MEMORY: Android reported low available RAM. Close other apps or use Guided Assistant mode.")
            return
        }

        inferenceExecutor.execute {
            val startMs = System.currentTimeMillis()
            try {
                synchronized(engineLock) {
                    if (activeEngine != null && activeModelId == modelId) {
                        val already = JSObject()
                        already.put("initialized", true)
                        already.put("modelId", modelId)
                        already.put("backend", activeBackendName)
                        already.put("loadTimeMs", 0)
                        call.resolve(already)
                        return@execute
                    }
                    releaseNativeResourcesLocked()

                    var loadedEngine: Engine? = null
                    var usedBackend = "CPU"

                    if (preferredBackend == "gpu") {
                        try {
                            val gpuCfg = EngineConfig(
                                modelPath = modelFile.absolutePath,
                                backend = Backend.GPU(),
                                maxNumTokens = maxNumTokens,
                                cacheDir = cacheDir().absolutePath
                            )
                            val gpuEngine = Engine(gpuCfg)
                            gpuEngine.initialize()
                            loadedEngine = gpuEngine
                            usedBackend = "GPU"
                        } catch (_: Throwable) {
                            // Safe automatic fallback to CPU if device GPU driver rejects OpenCL delegate
                        }
                    }

                    if (loadedEngine == null) {
                        val cpuCfg = EngineConfig(
                            modelPath = modelFile.absolutePath,
                            backend = Backend.CPU(),
                            maxNumTokens = maxNumTokens,
                            cacheDir = cacheDir().absolutePath
                        )
                        val cpuEngine = Engine(cpuCfg)
                        cpuEngine.initialize()
                        loadedEngine = cpuEngine
                        usedBackend = "CPU"
                    }

                    val convConfig = buildConversationConfig(systemPrompt)
                    activeEngine = loadedEngine
                    activeConversation = loadedEngine.createConversation(convConfig)
                    activeModelId = modelId
                    activeBackendName = usedBackend
                    currentSystemPrompt = systemPrompt
                }

                val res = JSObject()
                res.put("initialized", true)
                res.put("modelId", modelId)
                res.put("backend", activeBackendName)
                res.put("loadTimeMs", System.currentTimeMillis() - startMs)
                call.resolve(res)
            } catch (oom: OutOfMemoryError) {
                releaseNativeResourcesSync()
                call.reject("INSUFFICIENT_MEMORY: Device ran out of memory while loading model.")
            } catch (e: Throwable) {
                releaseNativeResourcesSync()
                call.reject("INIT_FAILED: ${e.message ?: "Failed to initialize LiteRT-LM engine."}")
            }
        }
    }

    private fun buildConversationConfig(systemPrompt: String): ConversationConfig {
        return ConversationConfig(
            systemInstruction = if (systemPrompt.isNotBlank()) Contents.of(systemPrompt) else null,
            samplerConfig = SamplerConfig(
                topK = 40,
                topP = 0.95,
                temperature = 0.35
            ),
            maxOutputToken = 512
        )
    }

    @PluginMethod
    fun resetConversation(call: PluginCall) {
        val systemPrompt = call.getString("systemPrompt") ?: currentSystemPrompt
        inferenceExecutor.execute {
            try {
                synchronized(engineLock) {
                    val engine = activeEngine
                    if (engine != null) {
                        try {
                            activeConversation?.close()
                        } catch (_: Throwable) {
                        }
                        currentSystemPrompt = systemPrompt
                        activeConversation = engine.createConversation(buildConversationConfig(systemPrompt))
                    }
                }
                val res = JSObject()
                res.put("reset", true)
                call.resolve(res)
            } catch (e: Throwable) {
                call.reject("RESET_FAILED: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun generateResponse(call: PluginCall) {
        val requestId = call.getString("requestId") ?: ""
        val prompt = call.getString("prompt") ?: ""
        val timeoutMs = (call.getInt("timeoutMs") ?: 45_000).toLong().coerceIn(5_000L, 120_000L)

        if (requestId.isBlank() || prompt.isBlank()) {
            call.reject("INVALID_ARGUMENTS: requestId and prompt are required.")
            return
        }

        val convSnapshot: Conversation?
        synchronized(engineLock) {
            convSnapshot = activeConversation
        }
        if (convSnapshot == null) {
            call.reject("MODEL_NOT_INITIALIZED: Initialize the on-device model before generating.")
            return
        }

        activeRequestId.set(requestId)
        val startedAck = JSObject()
        startedAck.put("accepted", true)
        startedAck.put("requestId", requestId)
        call.resolve(startedAck)

        inferenceExecutor.execute {
            val startMs = System.currentTimeMillis()
            var firstTokenMs = -1L
            var chunkCount = 0
            val fullText = StringBuilder()
            val finished = AtomicBoolean(false)

            // Timeout watchdog
            val watchdog = timeoutScheduler.schedule({
                if (finished.compareAndSet(false, true)) {
                    try {
                        convSnapshot.cancelProcess()
                    } catch (_: Throwable) {
                    }
                    emitLlmError(requestId, "TIMEOUT", "On-device generation timed out after ${timeoutMs / 1000}s.")
                }
            }, timeoutMs, TimeUnit.MILLISECONDS)
            activeTimeoutFuture.getAndSet(watchdog)?.cancel(false)

            try {
                convSnapshot.sendMessageAsync(
                    prompt,
                    object : MessageCallback {
                        override fun onMessage(message: Message) {
                            if (finished.get()) return
                            val chunk = message.toString()
                            if (chunk.isNotEmpty()) {
                                if (firstTokenMs < 0L) {
                                    firstTokenMs = System.currentTimeMillis() - startMs
                                }
                                chunkCount += 1
                                fullText.append(chunk)
                                val tokenEvt = JSObject()
                                tokenEvt.put("requestId", requestId)
                                tokenEvt.put("token", chunk)
                                tokenEvt.put("fullText", fullText.toString())
                                notifyListeners("llmToken", tokenEvt)
                            }
                        }

                        override fun onDone() {
                            if (finished.compareAndSet(false, true)) {
                                watchdog.cancel(false)
                                activeRequestId.compareAndSet(requestId, null)
                                val totalMs = System.currentTimeMillis() - startMs
                                val doneEvt = JSObject()
                                doneEvt.put("requestId", requestId)
                                doneEvt.put("fullText", fullText.toString())
                                doneEvt.put("latencyMs", totalMs)
                                doneEvt.put("ttftMs", if (firstTokenMs >= 0L) firstTokenMs else totalMs)
                                doneEvt.put("chunkCount", chunkCount)
                                notifyListeners("llmComplete", doneEvt)
                            }
                        }

                        override fun onError(throwable: Throwable) {
                            if (finished.compareAndSet(false, true)) {
                                watchdog.cancel(false)
                                activeRequestId.compareAndSet(requestId, null)
                                val msg = throwable.message ?: "On-device inference error."
                                val code = if (msg.contains("cancel", ignoreCase = true)) "CANCELLED" else "INFERENCE_ERROR"
                                emitLlmError(requestId, code, msg)
                            }
                        }
                    }
                )
            } catch (e: Throwable) {
                if (finished.compareAndSet(false, true)) {
                    watchdog.cancel(false)
                    activeRequestId.compareAndSet(requestId, null)
                    emitLlmError(requestId, "INFERENCE_ERROR", e.message ?: "Failed to start generation.")
                }
            }
        }
    }

    private fun emitLlmError(requestId: String, code: String, message: String) {
        val errEvt = JSObject()
        errEvt.put("requestId", requestId)
        errEvt.put("code", code)
        errEvt.put("message", message)
        notifyListeners("llmError", errEvt)
    }

    @PluginMethod
    fun cancelGeneration(call: PluginCall) {
        val reqId = call.getString("requestId") ?: activeRequestId.get()
        activeTimeoutFuture.getAndSet(null)?.cancel(false)
        synchronized(engineLock) {
            try {
                activeConversation?.cancelProcess()
            } catch (_: Throwable) {
            }
        }
        if (reqId != null) {
            activeRequestId.compareAndSet(reqId, null)
            emitLlmError(reqId, "CANCELLED", "Generation stopped by user.")
        }
        val res = JSObject()
        res.put("cancelled", true)
        call.resolve(res)
    }

    @PluginMethod
    fun unloadModel(call: PluginCall) {
        inferenceExecutor.execute {
            releaseNativeResourcesSync()
            val res = JSObject()
            res.put("unloaded", true)
            call.resolve(res)
        }
    }

    private fun releaseNativeResourcesAsync(reason: String) {
        inferenceExecutor.execute {
            val wasLoaded: Boolean
            synchronized(engineLock) {
                wasLoaded = activeEngine != null
                releaseNativeResourcesLocked()
            }
            if (wasLoaded) {
                val evt = JSObject()
                evt.put("reason", reason)
                notifyListeners("modelUnloaded", evt)
            }
        }
    }

    private fun releaseNativeResourcesSync() {
        synchronized(engineLock) {
            releaseNativeResourcesLocked()
        }
    }

    private fun releaseNativeResourcesLocked() {
        activeTimeoutFuture.getAndSet(null)?.cancel(false)
        try {
            activeConversation?.cancelProcess()
        } catch (_: Throwable) {
        }
        try {
            activeConversation?.close()
        } catch (_: Throwable) {
        }
        try {
            activeEngine?.close()
        } catch (_: Throwable) {
        }
        activeConversation = null
        activeEngine = null
        activeModelId = null
        activeBackendName = "CPU"
    }
}
