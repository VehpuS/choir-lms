#!/bin/sh
# Rebuilds the test tracks with ffmpeg. The committed files are already built.
# clicks-120: 2 s of silence (the "trim point" is at 2.000 s), then 12 clicks at
# 120 BPM (1 kHz, 15 ms). tone-12s: a soft 12 s tone, the first item of the
# playlist test.
set -e
cd "$(dirname "$0")"
CLICK="0.6*sin(2*PI*1000*t)*exp(-300*mod(t-2,0.5))*gte(t,2)*lt(mod(t-2,0.5),0.015)*lt(t,8)"
ffmpeg -v error -y -f lavfi -i "aevalsrc='$CLICK':s=44100:d=8.5" -ac 1 -c:a libmp3lame -b:a 128k clicks-120.mp3
ffmpeg -v error -y -f lavfi -i "aevalsrc='$CLICK':s=44100:d=8.5" -ac 1 -c:a aac -b:a 128k clicks-120.m4a
ffmpeg -v error -y -f lavfi -i "aevalsrc='0.08*sin(2*PI*330*t)*min(1,t)*min(1,12-t)':s=44100:d=12" -ac 1 -c:a libmp3lame -b:a 96k tone-12s.mp3
