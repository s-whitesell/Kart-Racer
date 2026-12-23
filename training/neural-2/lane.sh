#!/bin/bash
# lane.sh map:minutes:init ... : specialists one after another
for j in "$@"; do IFS=: read m t i <<< "$j"; bash special.sh $m $t $i std=0.15 std_end=0.06 lam=0.95 dodge=40; done
