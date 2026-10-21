const fs = require('fs');
const path = require('path');

const targetFile = path.resolve(__dirname, '../node_modules/react-native-date-picker/android/build.gradle');

if (fs.existsSync(targetFile)) {
  let content = fs.readFileSync(targetFile, 'utf8');
  if (content.includes("getDefaultProguardFile('proguard-android.txt')")) {
    content = content.replace(
      "getDefaultProguardFile('proguard-android.txt')",
      "getDefaultProguardFile('proguard-android-optimize.txt')"
    );
    fs.writeFileSync(targetFile, content, 'utf8');
    console.log('[fix-date-picker] Successfully updated proguard file in react-native-date-picker.');
  }
}
