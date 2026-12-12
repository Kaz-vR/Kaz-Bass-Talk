#!/bin/bash
# One-time setup of a battle machine (dev only). Usage: BT_DIR=/root/bt VITAL_ZIP=/path/VitalInstaller.zip bash setup.sh
# Reference plugins and presets are downloaded here, never committed. Vital comes from the owner's upload.
set -e
BT_DIR=${BT_DIR:-/root/bt}; HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$BT_DIR"/fit/tmp "$BT_DIR"/fit/src
cp -r "$HERE"/data/* "$BT_DIR"/; cp "$HERE"/bin/* "$BT_DIR"/; chmod +x "$BT_DIR"/lt_bench "$BT_DIR"/vst_bench "$BT_DIR"/host-linux
# Tyrell N6 (u-he, free)
if [ ! -f ~/.u-he/TyrellN6/TyrellN6.64.so ]; then
  mkdir -p "$BT_DIR"/n6pkg && cd "$BT_DIR"/n6pkg
  curl -sL -m 300 -o n6.tar.xz https://dl.u-he.com/releases/TyrellN6_300_public_beta_16976_Linux.tar.xz && tar xf n6.tar.xz
  (cd TyrellN6-16976 && ./install.sh --quiet --as-root)
fi
(apt-get install -y -q libxcb-keysyms1 libxcb-cursor0 libxcb-xkb1 libxkbcommon-x11-0 libxcb-util1 >/dev/null 2>&1 || (apt-get update -q >/dev/null 2>&1 && apt-get install -y -q libxcb-keysyms1 libxcb-cursor0 libxcb-xkb1 libxkbcommon-x11-0 libxcb-util1 >/dev/null 2>&1)) || true
ldd ~/.u-he/TyrellN6/TyrellN6.64.so | grep "not found" && echo "N6: missing libraries" || echo "N6 ok"
# Vital presets (public GitHub archives)
mkdir -p "$BT_DIR"/vitaldl && cd "$BT_DIR"/vitaldl
[ -d vitalpresets ] || timeout 600 git clone -q --depth 1 https://github.com/miserlou/vitalpresets.git
[ -d discord ] || GIT_LFS_SKIP_SMUDGE=1 timeout 1800 git clone -q --depth 1 https://github.com/ArcerionDev/vital_discord_preset_archive discord
[ -d qub1t ] || GIT_LFS_SKIP_SMUDGE=1 timeout 600 git clone -q --depth 1 https://github.com/jpriebe/qub1t-vital-presets qub1t
[ -d aquanode ] || GIT_LFS_SKIP_SMUDGE=1 timeout 600 git clone -q --depth 1 https://github.com/aquanodemusic/aquanode-soundscapes aquanode
echo "vital presets: $(find "$BT_DIR"/vitaldl -name '*.vital' | wc -l)"
# Vital plugin: from the owner's upload only
if [ -n "$VITAL_ZIP" ] && [ -f "$VITAL_ZIP" ]; then mkdir -p "$BT_DIR"/vital-pkg && cd "$BT_DIR"/vital-pkg && unzip -o -q "$VITAL_ZIP"; fi
[ -f "$BT_DIR"/vital-pkg/VitalInstaller/lib/vst/Vital.so ] && echo "Vital ok" || echo "Vital: waiting for the owner's VitalInstaller.zip upload"
# smoke test: our engine and N6 render
cd "$BT_DIR" && printf '0 on 48 100\n1 off 48\n1.5 end\n' > fit/tmp/t.txt
./vst_bench ~/.u-he/TyrellN6/TyrellN6.64.so fit/tmp/t.txt fit/tmp/n6.wav 48000 >/dev/null 2>&1 && echo "N6 render ok"
python3 -c "import sys; sys.path.insert(0, '$HERE/tools'); import lt; lt.render({}, '$BT_DIR/fit/tmp/t.txt', '$BT_DIR/fit/tmp/lt.wav'); print('engine render ok')"
