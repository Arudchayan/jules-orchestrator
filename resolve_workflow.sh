#!/bin/bash
sed -i '/<<<<<<< HEAD/d' src/lib/workflow-engine.ts
sed -i '/=======/,$d' src/lib/workflow-engine.ts
