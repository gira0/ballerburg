#!/usr/bin/env bash
# Usage: scripts/jdk-ok.sh <jdk-home>   Exit 0 if it is a JDK (with javac) of version >= 25.
# Ghidra 12.2 refuses anything older (application.java.min=25 in Ghidra/application.properties).
[ -x "$1/bin/java" ] && [ -x "$1/bin/javac" ] || exit 1
v="$("$1/bin/java" -version 2>&1 | sed -n 's/.* version "\([0-9]*\).*/\1/p' | head -n 1)"
[ "${v:-0}" -ge 25 ]
