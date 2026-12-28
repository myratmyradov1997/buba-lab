import { Session } from '../../src/vm/session.js'; import { makeConfig } from '../../src/sim/robot.js';
const run = (code, ms=300) => { const s = new Session({ lang:'cpp', field:{w:1000,h:1000,items:[]}, cfg: makeConfig('examples'), files:{'main.ino':code}}); try{ s.start(); s.run(ms);}catch(e){return 'CRASH '+e.stack} return s.lines.map(x=>(x[0]=='out'?'':'['+x[0]+']')+x[1]).join(''); };
console.log(run(`
#include <Wire.h>
#define N 5
#define SQ(x) ((x)*(x))
enum State { IDLE, RUN, STOP };
enum class Dir : uint8_t { Left, Right };
struct Point { float x, y; int tag = 7; float len() const { return sqrt(x*x + y*y); } };
class PID { public: float kp, ki, kd; PID(float p, float i, float d) : kp(p), ki(i), kd(d) { sum = 0; prev = 0; } float step(float e) { sum += e; float r = kp*e + ki*sum + kd*(e - prev); prev = e; return r; } private: float sum, prev; };
PID pid(1.5, 0.1, 2.0);
int a[N] = {1, 2, 3};
int grid[2][3] = {{1,2,3},{4,5,6}};
const char* names[] = {"один", "два", "три"};
volatile long cnt = 0;
State st = IDLE;
int fact(int n) { return n <= 1 ? 1 : n * fact(n - 1); }
void swap2(int &p, int &q) { int t = p; p = q; q = t; }
void fillA(int *p, int n) { for (int i = 0; i < n; i++) p[i] = i * i; }
float avg(const int arr[], size_t n) { long s = 0; for (size_t i = 0; i < n; ++i) s += arr[i]; return (float)s / n; }
int add(int a, int b = 10) { return a + b; }
float add(float a, float b) { return a + b + 0.5f; }
void setup() {
  Serial.begin(9600);
  Serial.println(fact(10)); int p = 1, q = 2; swap2(p, q); Serial.print(p); Serial.print(' '); Serial.println(q);
  fillA(a, N); for (int v : a) { Serial.print(v); Serial.print(","); } Serial.println();
  Serial.println(avg(a, N), 3); Serial.println(add(1)); Serial.println(add(1.0f, 2.0f));
  uint8_t u = 250; u += 10; Serial.println(u); int16_t w = 32767; w++; Serial.println(w); unsigned long t = 0; t--; Serial.println(t);
  Serial.println(7 / 2); Serial.println(7 / 2.0); Serial.println(-7 % 3); Serial.println(1 << 4 | 3, BIN); Serial.println(255, HEX);
  Point pt = {3, 4}; Serial.println(pt.len()); Point *pp = &pt; pp->x = 6; pp->y = 8; Serial.println(pp->len()); Serial.println(pt.tag); Point c2 = pt; c2.x = 0; Serial.println(pt.x);
  Serial.println(pid.step(2)); Serial.println(pid.step(1));
  switch (st) { case IDLE: Serial.println("idle"); case RUN: Serial.println("run"); break; default: Serial.println("def"); }
  Dir d = Dir::Right; if (d == Dir::Right) Serial.println("right");
  String s = "Привет"; s += ", мир "; s += 5; s += '!'; Serial.println(s); Serial.println(String(3.14159, 3) + "|" + String(42)); s.toUpperCase(); Serial.println(s);
  char buf[32]; snprintf(buf, sizeof(buf), "%05.2f|%3d|%-4s|%x|%c", 3.14159, 7, "ab", 255, 'z'); Serial.println(buf); Serial.println(strlen(buf));
  Serial.println(grid[1][2]); Serial.println(names[1]); int i = 0; do { i++; if (i == 3) continue; if (i > 5) break; } while (true); Serial.println(i);
  static int sc = 5; sc += SQ(3); Serial.println(sc); int arr2[] = {5, 4, 3}; Serial.println(sizeof(arr2) / sizeof(arr2[0])); auto f = 2.5f; Serial.println(f * 2);
  int x = 5; x ^= 3; x <<= 2; Serial.println(x); bool b = x; Serial.println(b); Serial.println(map(512, 0, 1023, 0, 255)); Serial.println(constrain(300, 0, 255)); Serial.println(max(3, 4.5)); Serial.println(abs(-5));
  const char *str = "abc"; while (*str) { Serial.print((int)*str++); Serial.print(' '); } Serial.println(); Serial.printf("%d %s %.1f\\n", 5, "x", 2.55);
  int m = 0; for (int i = 0, j = 10; i < j; i++, j--) m += j - i; Serial.println(m); Serial.println((x > 3) && !(x == 4) ? "yes" : "no"); int64_t big = 3000000000LL; Serial.println((long)(big / 1000)); 
}
int k = 0;
void loop() { static unsigned long last = 0; if (millis() - last >= 50) { last = millis(); k++; Serial.print(k); Serial.print(' '); } if (k == 4) { int z[3]; int idx = 3; z[idx] = 1; } }
`));
const errs = ['void setup(){ int x = 5 \n digitalWrite(10,1); }\nvoid loop(){}','void setup(){ digitalwrite(10,1); }\nvoid loop(){}','void setup(){ int x; Serial.println(x);}\nvoid loop(){}','void setup(){ if (1) { }\nvoid loop(){}','void setup(){ int a[3]; a = 5; }\nvoid loop(){}','void setup(){ String s="a"; int x = s; }\nvoid loop(){}','void setup(){ delay(); }\nvoid loop(){}','int f(int a){return a;}\nvoid setup(){ f(1,2); }\nvoid loop(){}','void setup(){ int x=3; if (x=4) x=1; float y; y=1/3; Serial.println("a"+x); }\nvoid loop(){}','void setup(){ char c="a"; }\nvoid loop(){}', 'void setup(){}\nvoid lop(){}','#include <Foo.h>\nvoid setup(){}\nvoid loop(){}','void setup(){ const int x=1; x=2; }\nvoid loop(){}','int x=5;\nvoid setup(){ x(3); for(int i=0;i<3;i++);{ } }\nvoid loop(){}'];
for (const e of errs) console.log('---', JSON.stringify(e), '\n' + run(e, 50));
