import fs from 'node:fs';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const [maj = 1, min = 0, pat = 0] = pkg.version.split('.').map(Number);
const versionCode = maj * 10000 + min * 100 + pat;

// 1. AndroidManifest.xml permissions + Deep Link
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
}
if (!manifest.includes('android:scheme="com.mcf.reembolsaai"')) {
  const intentFilter = [
    '            <intent-filter>',
    '                <action android:name="android.intent.action.VIEW" />',
    '                <category android:name="android.intent.category.DEFAULT" />',
    '                <category android:name="android.intent.category.BROWSABLE" />',
    '                <data android:scheme="com.mcf.reembolsaai" android:host="auth-callback" />',
    '            </intent-filter>',
    '        </activity>'
  ].join('\n');
  manifest = manifest.replace('        </activity>', intentFilter);
}
fs.writeFileSync(manifestPath, manifest, 'utf8');
console.log('Patched AndroidManifest.xml');

// 2. build.gradle versionName, versionCode & fixed PKCS12 release signingConfig
const gradlePath = 'android/app/build.gradle';
let gradle = fs.readFileSync(gradlePath, 'utf8');
gradle = gradle
  .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
  .replace(/versionName\s+"[^"]+"/, `versionName "${pkg.version}"`);

if (!gradle.includes('signingConfigs')) {
  const signingBlock = [
    '    signingConfigs {',
    '        release {',
    '            if (System.getenv("ANDROID_KEYSTORE_PASSWORD") != null) {',
    '                storeFile file("../reembolsa-release.p12")',
    '                storeType "PKCS12"',
    '                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")',
    '                keyAlias System.getenv("ANDROID_KEY_ALIAS")',
    '                keyPassword System.getenv("ANDROID_KEY_PASSWORD")',
    '            }',
    '        }',
    '    }',
    '    buildTypes {'
  ].join('\n');
  gradle = gradle.replace('    buildTypes {', signingBlock);
  gradle = gradle.replace(/release\s*\{\s*\n(\s*)minifyEnabled/, 'release {\n$1signingConfig signingConfigs.release\n$1minifyEnabled');
}
fs.writeFileSync(gradlePath, gradle, 'utf8');
console.log(`Patched build.gradle: versionName=${pkg.version}, versionCode=${versionCode}`);

// 3. MainActivity.java runtime permission request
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
console.log('Patched MainActivity.java');
