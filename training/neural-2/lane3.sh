#!/bin/bash
# lane2.sh map:minutes:init ... : specialists one after another, each the running mean of its own weights
for j in "$@"; do IFS=: read m t i <<< "$j"; bash special.sh $m $t $i std=0.12 std_end=0.06 lam=0.95 lr=2.5e-4 lr_end=5e-5 warm=60 norm=${NORM:-0} ${MORE}; done
