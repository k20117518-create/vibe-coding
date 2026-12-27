#!/bin/bash
set -eu
export ANDROID_SDK_ROOT="$PWD/.tools" ANDROID_HOME="$PWD/.tools" ANDROID_AVD_HOME="$PWD/.tools/avd"
mkdir -p "$ANDROID_AVD_HOME/thai.avd"
cat > "$ANDROID_AVD_HOME/thai.ini" <<END
avd.ini.encoding=UTF-8
path=$ANDROID_AVD_HOME/thai.avd
target=android-35
END
cat > "$ANDROID_AVD_HOME/thai.avd/config.ini" <<END
AvdId=thai
avd.ini.displayname=Thai Android 15
hw.cpu.arch=arm64
hw.cpu.ncore=4
hw.lcd.width=1080
hw.lcd.height=2340
hw.lcd.density=440
hw.ramSize=3584
hw.keyboard=yes
hw.audioInput=no
hw.gpu.enabled=yes
hw.gpu.mode=swiftshader_indirect
abi.type=arm64-v8a
image.sysdir.1=system-images/android-35/default/arm64-v8a/
disk.dataPartition.size=6G
tag.id=default
tag.display=Default
vm.heapSize=384
END
exec .tools/emulator/emulator -avd thai -no-snapshot -no-window -no-audio -no-boot-anim -port 5584 -gpu swiftshader_indirect -no-metrics
