package com.mayan.mobile

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import kotlinx.coroutines.launch
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.io.OutputStreamWriter

data class TitleItem(val id: String, val title: String, val slug: String, val type: String)
data class PlaybackInfo(val manifestUrl: String, val drmSystem: String?, val licenseUrl: String?, val requestToken: String?)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) { super.onCreate(savedInstanceState); setContent { MayanApp() } }
}

@Composable
fun MayanApp() {
    var api by remember { mutableStateOf("https://api.example.com/api/v1") }
    var token by remember { mutableStateOf("") }
    var refreshToken by remember { mutableStateOf("") }
    var profileId by remember { mutableStateOf("") }
    var titles by remember { mutableStateOf(listOf<TitleItem>()) }
    var selected by remember { mutableStateOf<TitleItem?>(null) }
    var manifest by remember { mutableStateOf<PlaybackInfo?>(null) }
    var status by remember { mutableStateOf("Set your API URL, then load the catalogue.") }
    var loading by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    MaterialTheme(colorScheme = darkColorScheme(primary = Color(0xFFF2C45A), background = Color(0xFF090B11), surface = Color(0xFF171B25))) {
        Column(Modifier.fillMaxSize().background(Color(0xFF090B11)).padding(18.dp)) {
            Text("MAYAN+", style = MaterialTheme.typography.headlineMedium, color = Color(0xFFF2C45A))
            OutlinedTextField(api, { api = it }, label = { Text("API base URL") }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(token, { token = it }, label = { Text("Access token") }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(refreshToken, { refreshToken = it }, label = { Text("Refresh token") }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(profileId, { profileId = it }, label = { Text("Profile UUID") }, modifier = Modifier.fillMaxWidth())
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(enabled = !loading, onClick = { scope.launch { loading = true; try { titles = loadTitles(api); status = "Loaded " + titles.size + " titles"; } catch (e: Exception) { status = e.message ?: "Catalogue failed"; } finally { loading = false } } }) { Text("Load catalogue") }
                Button(onClick = { scope.launch { try { val pair = refreshAccessToken(api, refreshToken); token = pair.first; refreshToken = pair.second; status = "Access token refreshed"; } catch (e: Exception) { status = e.message ?: "Refresh failed" } } }) { Text("Refresh token") }
                selected?.let { Button(onClick = { scope.launch { try { manifest = createPlayback(api, token, profileId, it.id); status = "Secure playback session created"; } catch (e: Exception) { status = e.message ?: "Playback failed" } } }) { Text("Play selected") } }
            }
            Text(status, color = Color.LightGray, modifier = Modifier.padding(vertical = 8.dp))
            manifest?.let { info -> PlayerSurface(info) }
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(titles) { item -> Card(Modifier.fillMaxWidth().clickable { selected = item; manifest = null }, colors = CardDefaults.cardColors(containerColor = if (selected?.id == item.id) Color(0xFF3B3322) else Color(0xFF171B25))) {
                    Column(Modifier.padding(14.dp)) { Text(item.title, color = Color.White, style = MaterialTheme.typography.titleMedium); Text(item.type, color = Color(0xFFF2C45A)) }
                } }
            }
        }
    }
}

@Composable
fun PlayerSurface(info: PlaybackInfo) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val player = remember(info) { ExoPlayer.Builder(context).build().apply {
        val media = MediaItem.Builder().setUri(info.manifestUrl)
        val uuid = when (info.drmSystem) { "WIDEVINE" -> C.WIDEVINE_UUID; "PLAYREADY" -> C.PLAYREADY_UUID; else -> null }
        if (uuid != null && !info.licenseUrl.isNullOrBlank()) {
            val drm = MediaItem.DrmConfiguration.Builder(uuid).setLicenseUri(info.licenseUrl)
            if (!info.requestToken.isNullOrBlank()) drm.setLicenseRequestHeaders(mapOf("Authorization" to ("Bearer " + info.requestToken)))
            media.setDrmConfiguration(drm.build())
        }
        setMediaItem(media.build()); prepare(); playWhenReady = true
    } }
    DisposableEffect(player) { onDispose { player.release() } }
    AndroidView(factory = { PlayerView(it).apply { this.player = player; useController = true } }, modifier = Modifier.fillMaxWidth().height(220.dp))
}

suspend fun loadTitles(api: String): List<TitleItem> = withContext(Dispatchers.IO) {
    val connection = URL(api.trimEnd('/') + "/catalog?limit=60").openConnection() as HttpURLConnection
    connection.connectTimeout = 10000; connection.readTimeout = 15000
    try { val text = connection.inputStream.bufferedReader().readText(); val array = org.json.JSONArray(text); (0 until array.length()).map { val x = array.getJSONObject(it); TitleItem(x.getString("id"), x.getString("title"), x.getString("slug"), x.getString("type")) } } finally { connection.disconnect() }
}

suspend fun createPlayback(api: String, token: String, profileId: String, contentId: String): PlaybackInfo = withContext(Dispatchers.IO) {
    require(token.isNotBlank() && profileId.isNotBlank()) { "Access token and profile UUID are required" }
    val connection = URL(api.trimEnd('/') + "/playback/sessions").openConnection() as HttpURLConnection
    connection.requestMethod = "POST"; connection.doOutput = true; connection.setRequestProperty("Content-Type", "application/json"); connection.setRequestProperty("Authorization", "Bearer " + token)
    connection.connectTimeout = 10000; connection.readTimeout = 15000
    try { OutputStreamWriter(connection.outputStream).use { it.write(JSONObject().put("profileId", profileId).put("contentId", contentId).toString()) }; val stream = if (connection.responseCode in 200..299) connection.inputStream else connection.errorStream; val result = JSONObject(stream.bufferedReader().readText()); if (connection.responseCode !in 200..299) error(result.optString("message", "Playback request failed")); val drm = result.optJSONObject("drm")
        val enabled = drm?.optBoolean("enabled") == true
        PlaybackInfo(result.getString("manifestUrl"), if (enabled) drm?.optString("system") else null, if (enabled) drm?.optString("licenseUrl") else null, if (enabled) drm?.optString("requestToken") else null)
    } finally { connection.disconnect() }
}


suspend fun refreshAccessToken(api: String, refreshToken: String): Pair<String, String> = withContext(Dispatchers.IO) {
    require(refreshToken.isNotBlank()) { "Refresh token is required" }
    val connection = URL(api.trimEnd('/') + "/auth/token/refresh").openConnection() as HttpURLConnection
    connection.requestMethod = "POST"; connection.doOutput = true; connection.setRequestProperty("Content-Type", "application/json")
    connection.connectTimeout = 10000; connection.readTimeout = 15000
    try {
        OutputStreamWriter(connection.outputStream).use { it.write(JSONObject().put("refreshToken", refreshToken).toString()) }
        val stream = if (connection.responseCode in 200..299) connection.inputStream else connection.errorStream
        val result = JSONObject(stream.bufferedReader().readText())
        if (connection.responseCode !in 200..299) error(result.optString("message", "Refresh failed"))
        Pair(result.getString("accessToken"), result.getString("refreshToken"))
    } finally { connection.disconnect() }
}
