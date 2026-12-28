#include <iostream>
#include <vector>
#include <string>
#include <map>
#include <set>
#include <queue>
#include <stack>
#include <deque>
#include <algorithm>
#include <numeric>
#include <functional>
#include <iomanip>
#include <cmath>
#include <climits>
#include <cstdio>
using namespace std;
typedef long long ll;
struct Robot { int x = 0, y = 0; char dir = 'N'; string name; void step(int n) { if (dir == 'N') y += n; else if (dir == 'E') x += n; else if (dir == 'S') y -= n; else x -= n; } double dist() const { return sqrt(x * x + y * y); } };
struct Edge { int to; ll w; bool operator<(const Edge& o) const { return w > o.w; } };
class Filter { vector<double> b; size_t n; public: Filter(size_t k) : n(k) {} double add(double v) { b.push_back(v); if (b.size() > n) b.erase(b.begin()); double s = 0; for (double x : b) s += x; return s / b.size(); } int size() const { return b.size(); } };
enum Mode { WAIT, GO, STOP = 7 };
int cnt = 0; ll memo[100];
ll fib(int n) { if (n < 2) return n; if (memo[n]) return memo[n]; return memo[n] = fib(n - 1) + fib(n - 2); }
void mul(int& a, int k = 3) { a *= k; cnt++; }
int main() {
    ios::sync_with_stdio(false); cin.tie(nullptr);
    Robot r; r.name = "Buba"; r.step(4); r.dir = 'E'; r.step(3); cout << r.name << " " << r.x << "," << r.y << " " << r.dist() << "\n";
    vector<vector<Edge>> g(5); auto add = [&](int a, int b, ll w) { g[a].push_back({b, w}); g[b].push_back({a, w}); };
    add(0, 1, 4); add(0, 2, 1); add(2, 1, 2); add(1, 3, 5); add(3, 4, 3);
    vector<ll> d(5, LLONG_MAX / 4); priority_queue<Edge> q; d[0] = 0; q.push({0, 0});
    while (!q.empty()) { Edge e = q.top(); q.pop(); if (e.w > d[e.to]) continue; for (const Edge& n : g[e.to]) if (d[e.to] + n.w < d[n.to]) { d[n.to] = d[e.to] + n.w; q.push({n.to, d[n.to]}); } }
    for (size_t i = 0; i < d.size(); i++) cout << d[i] << (i + 1 < d.size() ? ' ' : '\n');
    Filter f(3); for (int v : {10, 20, 40, 80}) cout << fixed << setprecision(3) << f.add(v) << ' '; cout << f.size() << endl;
    int a = 5; mul(a); mul(a, 2); cout << a << ' ' << cnt << ' ' << fib(60) << endl;
    map<string, vector<int>> m; m["left"].push_back(3); m["left"].push_back(1); m["right"] = {7, 8, 9}; for (auto& [k, v] : m) { sort(v.begin(), v.end()); cout << k << ':'; for (int x : v) cout << x << ' '; } cout << endl;
    auto it = m.find("left"); if (it != m.end()) cout << it->first << it->second.size() << endl; cout << (m.count("up") ? "есть" : "нет") << endl;
    set<pair<int, int>> s; s.insert({2, 1}); s.insert({1, 5}); s.insert({2, 0}); s.emplace(1, 5); for (auto& p : s) cout << p.first << '-' << p.second << ' '; cout << s.size() << endl;
    string t = "M1:50;M2:-30;"; int pos = 0; while (pos < (int)t.size()) { size_t c = t.find(':', pos), e = t.find(';', pos); int id = t[pos + 1] - '0', val = stoi(t.substr(c + 1, e - c - 1)); cout << id << '=' << val << ' '; pos = e + 1; } cout << endl;
    int arr[] = {5, 2, 8, 1, 9}; int n = sizeof(arr) / sizeof(arr[0]); sort(arr, arr + n, [](int x, int y) { return x > y; }); for (int i = 0; i < n; i++) cout << arr[i]; cout << ' ' << *min_element(arr, arr + n) << accumulate(arr, arr + n, 0) << endl;
    vector<int> v(10); iota(v.begin(), v.end(), 1); cout << count_if(v.begin(), v.end(), [](int x) { return x % 3 == 0; }) << ' ' << (lower_bound(v.begin(), v.end(), 7) - v.begin()) << endl; reverse(v.begin() + 2, v.begin() + 5); for (int x : v) cout << x << ' '; cout << endl;
    v.erase(unique(v.begin(), v.end()), v.end()); do { cnt++; } while (cnt < 10); cout << cnt << ' ' << (Mode)STOP << ' ' << GO << endl;
    unsigned char bt = 0x2C; for (int i = 7; i >= 0; i--) cout << ((bt >> i) & 1); cout << ' ' << (int)bt << ' ' << hex << 255 << dec << endl; ll big = 3000000000LL; cout << big * 3 << ' ' << (int)(big / 7) << ' ' << -7 / 2 << ' ' << -7 % 3 << endl;
    double x = 0.1 + 0.2; cout << setprecision(10) << x << endl; cout.unsetf(ios::fixed); printf("%5.2f|%-6d|%06d|%x|%c|%s|%%\n", 3.14159, 42, 42, 255, 'z', "hi"); vector<bool> used(4); used[2] = true; cout << used[1] << used[2] << endl;
    stack<int> st; st.push(1); st.push(2); st.top() += 5; cout << st.top() << st.size() << endl; string w(3, 'a'); w += 'b'; w = "x" + w; cout << w << w.length() << (w > "xa") << endl; vector<string> names = {"b", "a", "c"}; sort(names.begin(), names.end()); for (const auto& z : names) cout << z; cout << endl;
    int mat[3][3] = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}}; int tr = 0; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) if (i == j) tr += mat[i][j]; cout << tr << endl; pair<int, string> p = make_pair(4, "four"); auto [num, word] = p; cout << num << word << endl; swap(a, cnt); cout << a << ' ' << cnt << endl; switch (a % 3) { case 0: cout << "zero"; break; case 1: cout << "one"; break; default: cout << "two"; } cout << endl; vector<int> e; cout << e.empty() << max(1.5, 2.5) << ' ' << abs(-4) << ' ' << round(2.5) << ' ' << pow(2, 10) << endl;
    function<ll(ll, ll)> gg = [&](ll p, ll q) { return q ? gg(q, p % q) : p; }; cout << gg(48, 36) << endl; for (int i = 0, j = 5; i < j; i++, j--) cout << i * j << ' '; cout << endl; int k; while (cin >> k) cout << k * 2 << ' '; cout << endl;
}
