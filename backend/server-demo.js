const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(express.json());

console.log('=== STYX DEMO MODE ===');
console.log('Running with mock smartwatch forensic data (no MongoDB/ADB required)\n');

const mockArtifacts = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'packet_report.json'), 'utf-8')
);

// Build in-memory artifact store from packet_report.json
const artifactStore = {};
if (mockArtifacts.artifacts) {
  for (const [name, content] of Object.entries(mockArtifacts.artifacts)) {
    artifactStore[name] = {
      filename: name,
      content: content,
      size: Buffer.byteLength(content, 'utf-8'),
      uploadDate: new Date().toISOString()
    };
  }
}

// Mock filesystem tree (simulates a Galaxy Watch4 sdcard)
const mockFilesystemTree = {
  name: "sdcard",
  type: "folder",
  path: "",
  children: [
    {
      name: "DCIM", type: "folder", path: "DCIM", children: [
        {
          name: "Camera", type: "folder", path: "DCIM/Camera", children: [
            { name: "IMG_20241201_084500.jpg", type: "file", path: "DCIM/Camera/IMG_20241201_084500.jpg" },
            { name: "IMG_20241130_142300.jpg", type: "file", path: "DCIM/Camera/IMG_20241130_142300.jpg" }
          ]
        },
        {
          name: "Screenshots", type: "folder", path: "DCIM/Screenshots", children: [
            { name: "Screenshot_20241201_091015.png", type: "file", path: "DCIM/Screenshots/Screenshot_20241201_091015.png" }
          ]
        }
      ]
    },
    {
      name: "Download", type: "folder", path: "Download", children: [
        { name: "watch_face_config.json", type: "file", path: "Download/watch_face_config.json" },
        { name: "firmware_update_notes.txt", type: "file", path: "Download/firmware_update_notes.txt" }
      ]
    },
    {
      name: "Music", type: "folder", path: "Music", children: [
        { name: "offline_playlist.m3u", type: "file", path: "Music/offline_playlist.m3u" },
        { name: "track_01.mp3", type: "file", path: "Music/track_01.mp3" }
      ]
    },
    {
      name: "Samsung", type: "folder", path: "Samsung", children: [
        {
          name: "Health", type: "folder", path: "Samsung/Health", children: [
            { name: "heart_rate_log.csv", type: "file", path: "Samsung/Health/heart_rate_log.csv" },
            { name: "sleep_data_202412.json", type: "file", path: "Samsung/Health/sleep_data_202412.json" },
            { name: "step_count_log.csv", type: "file", path: "Samsung/Health/step_count_log.csv" },
            { name: "workout_history.json", type: "file", path: "Samsung/Health/workout_history.json" },
            { name: "spo2_readings.csv", type: "file", path: "Samsung/Health/spo2_readings.csv" },
            { name: "stress_log.csv", type: "file", path: "Samsung/Health/stress_log.csv" }
          ]
        },
        {
          name: "Wearable", type: "folder", path: "Samsung/Wearable", children: [
            { name: "device_config.xml", type: "file", path: "Samsung/Wearable/device_config.xml" },
            { name: "paired_devices.json", type: "file", path: "Samsung/Wearable/paired_devices.json" }
          ]
        }
      ]
    },
    {
      name: "Notifications", type: "folder", path: "Notifications", children: [
        { name: "notification_log.txt", type: "file", path: "Notifications/notification_log.txt" }
      ]
    },
    {
      name: "data", type: "folder", path: "data", children: [
        {
          name: "com.google.android.gms", type: "folder", path: "data/com.google.android.gms", children: [
            { name: "fitness_data.db", type: "file", path: "data/com.google.android.gms/fitness_data.db" },
            { name: "location_cache.json", type: "file", path: "data/com.google.android.gms/location_cache.json" }
          ]
        },
        {
          name: "com.samsung.android.wear.health", type: "folder", path: "data/com.samsung.android.wear.health", children: [
            { name: "biometric_data.db", type: "file", path: "data/com.samsung.android.wear.health/biometric_data.db" },
            { name: "ecg_readings.json", type: "file", path: "data/com.samsung.android.wear.health/ecg_readings.json" }
          ]
        }
      ]
    },
    {
      name: "Logs", type: "folder", path: "Logs", children: [
        { name: "bluetooth_connection.log", type: "file", path: "Logs/bluetooth_connection.log" },
        { name: "wifi_scan_history.log", type: "file", path: "Logs/wifi_scan_history.log" },
        { name: "system_events.log", type: "file", path: "Logs/system_events.log" }
      ]
    }
  ]
};

// Mock file contents for preview
const mockFileContents = {
  "Samsung/Health/heart_rate_log.csv": "timestamp,heart_rate_bpm,confidence,activity\n2024-12-01T07:00:00,62,HIGH,sleeping\n2024-12-01T07:30:00,58,HIGH,sleeping\n2024-12-01T08:14:22,72,HIGH,resting\n2024-12-01T08:22:15,72,HIGH,resting\n2024-12-01T08:42:17,78,HIGH,walking\n2024-12-01T09:45:12,82,HIGH,exercise\n2024-12-01T10:15:34,68,HIGH,recovery\n2024-12-01T10:30:00,65,HIGH,resting\n2024-12-01T11:00:00,70,HIGH,resting",
  "Samsung/Health/sleep_data_202412.json": JSON.stringify({
    date: "2024-12-01",
    total_sleep_minutes: 443,
    sleep_score: 82,
    bed_time: "2024-11-30T23:37:00",
    wake_time: "2024-12-01T07:00:00",
    stages: {
      deep: { minutes: 105, percentage: 23.7 },
      light: { minutes: 252, percentage: 56.9 },
      rem: { minutes: 86, percentage: 19.4 }
    },
    interruptions: 2,
    snoring_detected: false,
    blood_oxygen_avg: 97
  }, null, 2),
  "Samsung/Health/step_count_log.csv": "timestamp,steps,distance_km,calories_kcal\n2024-12-01T08:00:00,0,0.00,0\n2024-12-01T08:25:01,1247,0.89,78\n2024-12-01T09:01:33,2834,2.01,142\n2024-12-01T09:45:12,3612,2.56,180\n2024-12-01T10:15:33,4521,3.21,226\n2024-12-01T11:00:00,5102,3.62,255",
  "Samsung/Health/workout_history.json": JSON.stringify([
    {
      type: "Outdoor Walk",
      start_time: "2024-12-01T09:45:12",
      end_time: "2024-12-01T10:15:33",
      duration_seconds: 1821,
      distance_km: 2.4,
      calories_kcal: 156,
      avg_heart_rate: 82,
      max_heart_rate: 95,
      gps_route: [
        { lat: 12.9716, lon: 77.5946, timestamp: "2024-12-01T09:45:12" },
        { lat: 12.9720, lon: 77.5950, timestamp: "2024-12-01T09:55:00" },
        { lat: 12.9735, lon: 77.5962, timestamp: "2024-12-01T10:05:00" },
        { lat: 12.9718, lon: 77.5948, timestamp: "2024-12-01T10:15:33" }
      ]
    }
  ], null, 2),
  "Samsung/Health/spo2_readings.csv": "timestamp,spo2_percent,confidence\n2024-12-01T07:00:00,97,HIGH\n2024-12-01T07:30:00,98,HIGH\n2024-12-01T08:00:00,97,HIGH\n2024-12-01T09:00:00,96,MEDIUM\n2024-12-01T10:00:00,98,HIGH",
  "Samsung/Health/stress_log.csv": "timestamp,stress_level,category\n2024-12-01T08:00:00,28,LOW\n2024-12-01T09:00:00,35,NORMAL\n2024-12-01T10:00:00,42,NORMAL\n2024-12-01T11:00:00,55,MODERATE",
  "Download/watch_face_config.json": JSON.stringify({
    face_name: "Digital Dashboard Pro",
    complications: ["heart_rate", "steps", "battery", "weather"],
    always_on_display: true,
    color_theme: "dark_blue",
    font: "Roboto Condensed"
  }, null, 2),
  "Download/firmware_update_notes.txt": "Galaxy Watch4 Firmware Update - R880XXU1GXK2\nDate: November 15, 2024\n\nChanges:\n- Security patch level: November 2024\n- Improved heart rate accuracy during workouts\n- Fixed Bluetooth connectivity issues with certain phones\n- Battery optimization improvements\n- Updated Google Play Services for WearOS\n- Fall detection sensitivity adjustment",
  "Samsung/Wearable/paired_devices.json": JSON.stringify({
    primary_phone: {
      name: "Galaxy S24 Ultra",
      model: "SM-S928B",
      bluetooth_address: "00:1A:7D:DA:71:13",
      paired_date: "2024-01-15",
      last_sync: "2024-12-01T09:15:34"
    },
    accessories: [
      { name: "Galaxy Buds2 Pro", address: "44:5E:F3:22:AB:11", type: "audio" }
    ]
  }, null, 2),
  "Notifications/notification_log.txt": "2024-12-01 11:00:15 | CALENDAR | Team standup in 30 minutes\n2024-12-01 10:30:22 | WHATSAPP | Priya: Can you check the report I sent?\n2024-12-01 09:10:15 | PHONE | Incoming call: Rahul (+91-9876543210) - REJECTED\n2024-12-01 08:35:12 | WHATSAPP | Priya: Good morning! Meeting at 11?\n2024-12-01 08:05:22 | SAMSUNG HEALTH | Sleep Summary: 7h 23min, Score: 82/100\n2024-12-01 07:30:00 | WEATHER | Bangalore - 24C, Partly Cloudy. High: 29C",
  "Logs/bluetooth_connection.log": "2024-12-01 07:00:12 BT CONNECTED Galaxy S24 Ultra [00:1A:7D:DA:71:13] RSSI=-38\n2024-12-01 08:30:44 BT DISCONNECTED Galaxy S24 Ultra [00:1A:7D:DA:71:13] reason=OUT_OF_RANGE\n2024-12-01 08:30:45 BT RECONNECTING Galaxy S24 Ultra...\n2024-12-01 08:30:47 BT CONNECTED Galaxy S24 Ultra [00:1A:7D:DA:71:13] RSSI=-45\n2024-12-01 09:15:33 BT DATA_SYNC started: 847 data points\n2024-12-01 09:15:34 BT DATA_SYNC complete",
  "Logs/wifi_scan_history.log": "2024-12-01 07:00:12 CONNECTED HomeNet-5G [D4:35:1D:62:33:F7] signal=-42dBm freq=5240MHz\n2024-12-01 08:30:45 DISCONNECTED HomeNet-5G reason=OUT_OF_RANGE\n2024-12-01 08:31:00 SCAN_RESULTS: 5 networks found\n2024-12-01 11:00:15 CONNECTED OfficeNet-5G [A4:CF:12:B8:3D:E1] signal=-55dBm freq=5180MHz",
  "Logs/system_events.log": "2024-12-01 07:00:00 SYSTEM BOOT completed in 12.3s\n2024-12-01 07:00:05 WRIST_DETECT sensor activated\n2024-12-01 08:14:00 SCREEN_UNLOCK method=WRIST_DETECTION\n2024-12-01 09:45:12 WORKOUT_START type=OUTDOOR_WALK gps=ON\n2024-12-01 10:15:33 WORKOUT_END duration=1821s\n2024-12-01 11:00:00 POWER battery=67% charging=NO estimated_remaining=18h",
  "data/com.google.android.gms/location_cache.json": JSON.stringify({
    cached_locations: [
      { lat: 12.9352, lon: 77.6245, accuracy: 25, provider: "network", time: "2024-12-01T07:00:00" },
      { lat: 12.9716, lon: 77.5946, accuracy: 4.2, provider: "gps", time: "2024-12-01T08:45:00" },
      { lat: 12.9780, lon: 77.5890, accuracy: 30, provider: "network", time: "2024-12-01T11:00:15" }
    ]
  }, null, 2),
  "Music/offline_playlist.m3u": "#EXTM3U\n#EXTINF:240,Artist - Track 01\ntrack_01.mp3\n#EXTINF:195,Artist - Track 02\ntrack_02.mp3"
};

// === API Routes ===

app.get("/api/status", (req, res) => {
  res.json({ message: "Forensic Artifact Express API is running (DEMO MODE)" });
});

// Device status - always "connected" in demo mode
app.get('/api/device-status', (req, res) => {
  res.json({
    status: 'connected',
    message: 'Device is connected and authorized (DEMO - Galaxy Watch4 SM-R880)'
  });
});

// Acquire data (SmartWatch) - return mock data immediately
app.get('/api/packet-report', (req, res) => {
  const { source } = req.query;
  console.log('Request came from:', source);

  if (source === 'SmartWatch') {
    console.log('Serving mock SmartWatch forensic data...');
    res.json({
      success: true,
      docxFileName: 'Forensic_Log_Report.docx',
      downloadUrl: '/api/download/Forensic_Log_Report.docx',
      artifacts: mockArtifacts.artifacts,
      message: "Demo data loaded successfully - Galaxy Watch4 forensic artifacts"
    });
  } else {
    res.json(mockArtifacts);
  }
});

// Filesystem endpoints
app.get('/api/filesystem', (req, res) => {
  console.log('Serving mock filesystem tree...');
  res.json(mockFilesystemTree);
});

app.get('/api/scan-folders', (req, res) => {
  const folders = mockFilesystemTree.children.map(c => c.name);
  console.log(`Found ${folders.length} folders:`, folders);
  res.json(folders);
});

app.get('/api/scan-folder', (req, res) => {
  const folderPath = req.query.path;
  if (!folderPath) return res.status(400).json({ error: 'Folder path is required' });

  const findFolder = (node, targetPath) => {
    if (node.path === targetPath) return node;
    if (node.children) {
      for (const child of node.children) {
        const found = findFolder(child, targetPath);
        if (found) return found;
      }
    }
    return null;
  };

  const folder = findFolder(mockFilesystemTree, folderPath);
  if (folder) {
    res.json(folder);
  } else {
    res.status(404).json({ error: 'Folder not found' });
  }
});

// File preview - serve mock file content
app.get('/api/file-preview', (req, res) => {
  const filePath = req.query.path;
  const includeContent = req.query.include_content === 'true';

  if (!filePath) return res.status(400).json({ error: 'File path is required' });

  const ext = path.extname(filePath).toLowerCase();
  const isTextFile = ['.txt', '.json', '.xml', '.html', '.css', '.js', '.log', '.md', '.csv', '.m3u'].includes(ext);

  const content = mockFileContents[filePath];
  const response = {
    path: filePath,
    name: path.basename(filePath),
    size: content ? Buffer.byteLength(content, 'utf-8') : 1024,
    mimeType: isTextFile ? 'text/plain' : 'application/octet-stream',
    isText: isTextFile,
    preview: content ? content.substring(0, 200) : 'Binary file'
  };

  if (includeContent && content) {
    response.content = content;
    response.hash = crypto.createHash('sha256').update(content).digest('hex');
  } else if (!content && includeContent) {
    response.content = `[Demo Mode] Content not available for: ${filePath}`;
    response.hash = crypto.createHash('sha256').update(response.content).digest('hex');
  }

  res.json(response);
});

// === Smart Assistant Demo Flow ===
const demoSessions = {};

const mockAlexaData = {
  voiceHistory: [
    { timestamp: "2024-12-01T08:05:22", command: "Alexa, what's the weather today?", response: "Currently 24 degrees celsius in Bangalore, partly cloudy" },
    { timestamp: "2024-12-01T08:42:15", command: "Alexa, set a timer for 10 minutes", response: "Ten minutes, starting now" },
    { timestamp: "2024-12-01T09:10:00", command: "Alexa, call Rahul", response: "Calling Rahul on mobile" },
    { timestamp: "2024-12-01T09:35:44", command: "Alexa, play morning playlist", response: "Playing your morning playlist from Spotify" },
    { timestamp: "2024-12-01T10:15:33", command: "Alexa, remind me about team meeting at 11", response: "Reminder set for 11:00 AM: team meeting" },
    { timestamp: "2024-12-01T11:30:00", command: "Alexa, what's on my calendar?", response: "You have 2 events: Team standup at 2 PM and project review at 4 PM" },
    { timestamp: "2024-12-01T14:20:12", command: "Alexa, turn off living room lights", response: "OK, turning off 3 lights" },
    { timestamp: "2024-12-01T18:00:00", command: "Alexa, order more coffee pods", response: "Adding Nespresso pods to your cart. Would you like to checkout?" },
    { timestamp: "2024-12-01T21:15:00", command: "Alexa, set alarm for 7 AM", response: "Alarm set for 7:00 AM tomorrow" },
    { timestamp: "2024-12-01T22:30:00", command: "Alexa, good night", response: "Good night. Turning off all lights, locking front door, setting thermostat to 22 degrees" }
  ],
  deviceInfo: {
    name: "Echo Dot (4th Gen)",
    serialNumber: "G0911W0793410KRP",
    macAddress: "FC:65:DE:3A:B2:11",
    firmwareVersion: "721131420",
    registeredEmail: "demo@example.com",
    location: "Living Room",
    timezone: "Asia/Kolkata"
  },
  connectedDevices: [
    { name: "Philips Hue Bridge", type: "Smart Lighting", status: "Connected" },
    { name: "Samsung Smart TV", type: "Entertainment", status: "Connected" },
    { name: "Yale Smart Lock", type: "Security", status: "Connected" },
    { name: "Nest Thermostat", type: "Climate", status: "Offline" }
  ],
  routines: [
    { name: "Good Morning", trigger: "Voice: Alexa, good morning", actions: "Turn on lights, read weather, read calendar" },
    { name: "Good Night", trigger: "Voice: Alexa, good night", actions: "Turn off lights, lock doors, set thermostat" },
    { name: "Movie Time", trigger: "Voice: Alexa, movie time", actions: "Dim lights, turn on TV, set volume" }
  ]
};

const demoLogSequence = [
  { delay: 0, message: "Initializing Smart Assistant extraction pipeline..." },
  { delay: 1500, message: "Connecting to Amazon Alexa services..." },
  { delay: 3000, message: "Authenticating with provided credentials..." },
  { delay: 4500, message: "Authentication successful — session established" },
  { delay: 6000, message: "Extracting voice command history..." },
  { delay: 7500, message: "Retrieved 10 voice interactions" },
  { delay: 9000, message: "Extracting connected device information..." },
  { delay: 10500, message: "Found 4 connected smart home devices" },
  { delay: 12000, message: "Extracting routine configurations..." },
  { delay: 13500, message: "Computing SHA-256 hashes for evidence integrity..." },
  { delay: 15000, message: "Data extraction complete — ready for download" }
];

app.post('/api/packet-report', (req, res) => {
  const { source } = req.body;
  if (source === 'SmartAssistant') {
    const requestId = 'demo-' + Date.now();
    demoSessions[requestId] = { startTime: Date.now(), cancelled: false };
    console.log(`Smart Assistant demo session started: ${requestId}`);
    res.json({ requestId });
  } else {
    res.status(400).json({ error: 'Unknown source' });
  }
});

app.get('/api/2fa-status/:id', (req, res) => {
  const session = demoSessions[req.params.id];
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (session.cancelled) return res.json({ status: 'cancelled' });

  const elapsed = Date.now() - session.startTime;
  const logs = demoLogSequence
    .filter(l => elapsed >= l.delay)
    .map(l => ({ message: l.message, timestamp: new Date(session.startTime + l.delay).toISOString() }));

  const done = elapsed >= 15000;
  res.json({ status: done ? 'complete' : 'processing', done, logs });
});

app.get('/api/download/:id', (req, res) => {
  const session = demoSessions[req.params.id];
  if (!session) return res.status(404).json({ error: 'Session not found' });

  const report = JSON.stringify(mockAlexaData, null, 2);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="alexa_voice_data.json"');
  res.send(report);
});

app.post('/api/submit-otp/:id', (req, res) => {
  res.json({ success: true, message: 'OTP accepted (demo mode)' });
});

app.post('/api/cancel-acquisition/:id', (req, res) => {
  const session = demoSessions[req.params.id];
  if (session) session.cancelled = true;
  res.json({ success: true, message: 'Cancelled' });
});

// Artifacts list (GridFS substitute)
app.get("/artifacts", (req, res) => {
  const result = Object.values(artifactStore).map(f => ({
    filename: f.filename,
    uploadDate: f.uploadDate,
    size: f.size
  }));
  res.json({ artifacts: result });
});

// Artifact content
app.get("/artifact/content/:filename", (req, res) => {
  const { filename } = req.params;
  const artifact = artifactStore[filename];
  if (!artifact) return res.status(404).json({ error: "File not found" });
  res.json({ filename, content: artifact.content });
});

// Artifact download
app.get("/artifact/download/:filename", (req, res) => {
  const { filename } = req.params;
  const artifact = artifactStore[filename];
  if (!artifact) return res.status(404).json({ error: "File not found" });

  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(artifact.content);
});

const PORT = process.env.PORT || 5000;

// Serve React build in production
const buildPath = path.join(__dirname, '..', 'build');
if (fs.existsSync(buildPath)) {
  app.use(express.static(buildPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/artifact') || req.path.startsWith('/artifacts')) return next();
    res.sendFile(path.join(buildPath, 'index.html'));
  });
  console.log('Serving React build from', buildPath);
}

app.use((err, req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`\n Server running on port ${PORT} (DEMO MODE)`);
  console.log(` Mock artifacts: ${Object.keys(artifactStore).length} files`);
  console.log(` Mock filesystem: ${mockFilesystemTree.children.length} top-level folders`);
  console.log(` Mock file previews: ${Object.keys(mockFileContents).length} files with content\n`);
});
