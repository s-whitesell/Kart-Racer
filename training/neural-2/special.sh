#!/bin/bash
# special.sh map minutes init : a specialist for one map: half its races are practice on a clear road, half full races. Two of these fit on four cores
m=$1; mask=""; for q in redwood coast sunway tokyo iceland bayou canyon; do [ $q = $m ] && mask+=",1" || mask+=",0"; done
python3 ppo.py out=runs/s/$m init=$3 minutes=$2 workers=2 envs=8 batch=4608 maps=${mask:1} gamma=0.99 lam=0.93 save=4 shape=1 lr=3e-4 lr_end=7e-5 std=0.1 std_end=0.05 ent=0.0015 ent_end=0.0004 apart=0.45 items=0.8 rolling=0.6 mixed=0.15 stun=0.3 near=0 spin=1 rail=0.4 ask=${ASK:-0} box=0.15 hold=${HOLD:-0.85} "${@:4}"
