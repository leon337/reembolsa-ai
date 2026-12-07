import fs from 'node:fs';
import path from 'node:path';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const [maj = 1, min = 0, pat = 0] = pkg.version.split('.').map(Number);
const versionCode = maj * 10000 + min * 100 + pat;

// 1. AndroidManifest.xml permissions for Camera & Gemini 3.8 Live Audio
const manifestPath = 'android/app/src/main/AndroidManifest.xml';
let manifest = fs.readFileSync(manifestPath, 'utf8');
const perms = [
  '    <uses-permission android:name="android.permission.CAMERA" />',
  '    <uses-permission android:name="android.permission.RECORD_AUDIO" />',
  '    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
  '    <uses-feature android:name="android.hardware.camera" android:required="false" />'
];
const toAdd = perms.filter((p) => !manifest.includes(p.trim())).join('\n');
if (toAdd) {
  manifest = manifest.replace('<application', toAdd + '\n\n    <application');
  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('Patched AndroidManifest.xml with CAMERA & RECORD_AUDIO permissions');
}

// 2. build.gradle versionName & versionCode from package.json
const gradlePath = 'android/app/build.gradle';
let gradle = fs.readFileSync(gradlePath, 'utf8');
gradle = gradle
  .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
  .replace(/versionName\s+"[^"]+"/, `versionName "${pkg.version}"`);
fs.writeFileSync(gradlePath, gradle, 'utf8');
console.log(`Patched build.gradle: versionName=${pkg.version}, versionCode=${versionCode}`);

// 3. MainActivity.java runtime permission request for Camera & Microphone
const mainActPath = 'android/app/src/main/java/com/mcf/reembolsaai/MainActivity.java';
const mainActJava = `package com.mcf.reembolsaai;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Bundle;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends BridgeActivity {
    private static final int REQ_MEDIA_PERMS = 1001;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestMediaPermissionsIfNeeded();
    }

    private void requestMediaPermissionsIfNeeded() {
        String[] perms = new String[] {
            Manifest.permission.CAMERA,
            Manifest.permission.RECORD_AUDIO
        };
        List<String> missing = new ArrayList<>();
        for (String p : perms) {
            if (ContextCompat.checkSelfPermission(this, p) != PackageManager.PERMISSION_GRANTED) {
                missing.add(p);
            }
        }
        if (!missing.isEmpty()) {
            ActivityCompat.requestPermissions(this, missing.toArray(new String[0]), REQ_MEDIA_PERMS);
        }
    }
}
`;
fs.writeFileSync(mainActPath, mainActJava, 'utf8');
console.log('Patched MainActivity.java with runtime Camera/Mic permission check');

// 4. Deep Link intent-filter for Google OAuth (com.mcf.reembolsaai://auth-callback)
let m2 = fs.readFileSync(manifestPath, 'utf8');
if (!m2.includes('android:scheme="com.mcf.reembolsaai"')) {
  const intentFilter = `            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="com.mcf.reembolsaai" android:host="auth-callback" />
            </intent-filter>
        </activity>`;
  m2 = m2.replace('        </activity>', intentFilter);
  fs.writeFileSync(manifestPath, m2, 'utf8');
  console.log('Patched AndroidManifest.xml with OAuth Deep Link com.mcf.reembolsaai://auth-callback');
}

// 5. Configure Release Signing (PKCS12 keystore) in android/app/build.gradle
let g2 = fs.readFileSync(gradlePath, 'utf8');
if (!g2.includes('signingConfigs')) {
  const signingBlock = `    signingConfigs {
        release {
            if (System.getenv("ANDROID_KEYSTORE_PASSWORD") != null) {
                storeFile file("../reembolsa-release.p12")
                storeType "PKCS12"
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS")
                keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            }
        }
    }
    buildTypes {`;
  g2 = g2.replace('    buildTypes {', signingBlock);
  g2 = g2.replace(
    '        release {
            minifyEnabled false',
    '        release {
            signingConfig signingConfigs.release
            minifyEnabled false'
  );
  fs.writeFileSync(gradlePath, g2, 'utf8');
  console.log('Patched build.gradle with fixed PKCS12 release signingConfig');
}
