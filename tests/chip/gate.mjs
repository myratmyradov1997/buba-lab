// Сборка программы C++ для эмулятора: до setup() плата ждёт компьютер и поднимает GP25, код ученика не меняется.
import { build, PICO } from './compile.mjs';
const GATE = empty => `#include <Arduino.h>
extern "C" void __real_setup();
extern "C" void __wrap_setup() {
  pinMode(25, OUTPUT);
  while (!Serial || !Serial.available()) delay(1);
  Serial.read();
  digitalWrite(25, HIGH);
  __real_setup();
  ${empty ? 'Serial.flush(); digitalWrite(25, LOW);' : ''}
}
`;
export const wrap = (name, src) => build(name, src, { fqbn: PICO, keep: true, files: { 'gate.cpp': GATE(/void\s+loop\s*\(\s*\)\s*\{\s*(\/\/[^\n]*\s*)*\}/.test(src)) }, props: ['compiler.c.elf.extra_flags=-Wl,--wrap=setup'] });
