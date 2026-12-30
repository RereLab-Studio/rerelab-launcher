// Compteur F9 et menu F10 de RéRéLab : disposition, découpe et couleurs. Appelé par le moteur à la place de ses propres dessins.
typedef unsigned int u32; typedef unsigned char u8; typedef unsigned long long u64;
__asm__(".text\n.globl blob\nblob: .byte 0x5a\n");
extern const char blob[] __asm__("blob");
static inline u64 base(void) { u64 a = (u64)blob; __asm__("" : "+r"(a)); return a - BLOB_RVA; }
#define FN(T, rva) ({ __typeof__(T) *f_ = (__typeof__(T) *)(base() + (rva)); __asm__("" : "+r"(f_)); f_; })
typedef struct { u64 c0; u8 *rgb; u64 n0, c1; u8 *a; u64 n1; u32 w, h, r; } Image;
typedef struct { float x, y, w, h; u8 kind, rest[55]; } Item;
typedef struct { u64 cap; Item *p; u64 n; float w, h; } Layout;
static inline float lo(float a, float b) { return a < b ? a : b; }
static inline float hi(float a, float b) { return a > b ? a : b; }
static inline float cl(float v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
#define IN static inline __attribute__((always_inline))
#include "marque.h"
// Cadran : du violet au rose, puis à l’orange.
static const u8 IRIS[3][3] = {{139, 92, 255}, {255, 61, 151}, {255, 154, 77}};
IN void iris(float t, float *o) {
  t = cl(t) * 1.999f; int k = (int)t; t -= k;
  for (int i = 0; i < 3; i++) o[i] = IRIS[k][i] * (1 - t) + IRIS[k + 1][i] * t;
}
IN void move(u8 *d, const u8 *s, u64 n) { __asm__ volatile("rep movsb" : "+D"(d), "+S"(s), "+c"(n) :: "memory"); }
IN u32 px(float v, float s) { return v <= 0 ? 0 : (u32)(v * s + .5f); }
IN int whole(const Image *im) { return im->w && im->h && im->n1 >= (u64)im->w * im->h && im->n0 >= (u64)im->w * im->h; }
#define GET FN(void *(u64, u64), 0xa2b470)
#define FREE FN(void (void *), 0xa3c470)
// Copie de l’image d’origine : on y prend chaque morceau pour le poser à sa nouvelle place.
typedef struct { u8 *rgb, *a; u32 w, h; u8 bg[4]; } Copy;
IN void paste(Image *o, const Copy *c, float s, float sx, float sy, float w, float h, float dx, float dy) {
  u32 X = px(sx, s), Y = px(sy, s), W = px(w, s), H = px(h, s), x = px(dx, s), y = px(dy, s);
  if (X >= o->w || x >= o->w) return;
  if (W > o->w - X) W = o->w - X; if (W > o->w - x) W = o->w - x;
  for (u32 j = 0; j < H && Y + j < o->h && y + j < o->h; j++) {
    u64 f = (u64)(Y + j) * o->w + X, t = (u64)(y + j) * o->w + x;
    move(o->rgb + 3 * t, c->rgb + 3 * f, 3 * (u64)W); move(o->a + t, c->a + f, W);
  }
}
// Le mot RéRéLab, posé en blanc.
IN float word(float x, float y) {
  if (x < 0 || y < 0 || x >= MW - 1 || y >= MH - 1) return 0;
  u32 i = (u32)x, j = (u32)y; float u = x - i, v = y - j, o = 0;
  for (u32 k = 0; k < 4; k++) { u32 n = (j + (k >> 1)) * MW + i + (k & 1); o += ((MARQUE[n >> 1] >> (n & 1) * 4) & 15) * ((k & 1) ? u : 1 - u) * ((k >> 1) ? v : 1 - v); }
  return o / 15;
}
IN void over(Image *o, u32 x, u32 y, float r, float g, float b, float m) { // peint par-dessus, couleurs déjà multipliées
  u64 i = (u64)y * o->w + x; u8 *q = o->rgb + 3 * i; float k = 1 - m;
  q[0] = lo(255, q[0] * k + r * m + .5f); q[1] = lo(255, q[1] * k + g * m + .5f); q[2] = lo(255, q[2] * k + b * m + .5f); o->a[i] = lo(255, o->a[i] * k + 255 * m + .5f);
}
IN void sign(Image *o, float s, float dx, float dy, float size) {
  float z = MH / (size * s), e = z * .25f; u32 x0 = px(dx, s), y0 = px(dy, s), w = (u32)(MW / z), h = (u32)(size * s);
  for (u32 y = 0; y <= h && y0 + y < o->h; y++) for (u32 x = 0; x <= w && x0 + x < o->w; x++) {
    float X = x * z, Y = y * z, m = (word(X - e, Y - e) + word(X + e, Y - e) + word(X - e, Y + e) + word(X + e, Y + e)) * .25f;
    if (m > 0) over(o, x0 + x, y0 + y, 255, 255, 255, m);
  }
}
IN float corner(float fx, float fy, float w, float h, float rad) { // part couverte par un rectangle aux coins ronds
  float x = lo(fx, w - fx), y = lo(fy, h - fy), d = lo(x, y), a = rad - x, b = rad - y;
  if (a > 0 && b > 0) d = rad - __builtin_sqrtf(a * a + b * b);
  return cl(d + .5f);
}
// Fond noir et net, coins ronds, et l’orange d’origine devient rose.
IN void finish(Image *im, float s, float cut, float fond) {
  u32 w = im->w, h = im->h; u8 *q = im->rgb, *a = im->a; float rad = cut * s; u32 R = (u32)rad + 1;
  if (!whole(im)) return;
  int back = (int)(fond * 256);
  for (u32 y = 0; y < h; y++) {
    int edge = y < R || y + R >= h;
    for (u32 x = 0; x < w; x++, q += 3, a++) {
      int al = *a, r = q[0], g = q[1], b = q[2], d = r - b;
      if (d > 12) { // orange (249, 115, 22) vers rose (255, 61, 151)
        float m = lo(1, (d + .039f * al) / 227), off = g - .024f * al * (1 - m) - 115 * m;
        if (off < 10 + 58 * m && off > -10 - 12 * m) { m *= cl((m - .05f) * 25); r += (int)(6 * m); g -= (int)(54 * m); b += (int)(129 * m); if (r > 255) r = 255; if (g < 0) g = 0; }
      }
      int v = (255 - al) * back >> 8; al += v; r += 11 * v >> 8; g += 11 * v >> 8; b += 13 * v >> 8;
      if (edge || x < 2 || x + 2 >= w || x < R || x + R >= w) {
        float fx = x + .5f, fy = y + .5f, k = corner(fx, fy, w, h, rad), e = (k - corner(fx - s, fy - s, w - 2 * s, h - 2 * s, rad - s)) * .11f;
        if (e > 0) { r += (int)((255 - r) * e); g += (int)((255 - g) * e); b += (int)((255 - b) * e); }
        if (k < 1) { r = (int)(r * k); g = (int)(g * k); b = (int)(b * k); al = (int)(al * k); }
      }
      q[0] = r > 255 ? 255 : r; q[1] = g > 255 ? 255 : g; q[2] = b > 255 ? 255 : b; *a = al > 255 ? 255 : al;
    }
  }
  im->r = 0;
}
IN int ink(const Copy *c, u32 x, u32 y0, u32 y1) { // y a-t-il du texte dans cette colonne ?
  for (u32 y = y0; y < y1; y++) { const u8 *q = c->rgb + 3 * ((u64)y * c->w + x); if (q[0] > 84 || q[1] > 84 || q[2] > 84) return 1; }
  return 0;
}
// Trouve les mots ou groupes de mots d’une ligne, séparés d’au moins « gap ».
IN u32 parts(const Copy *c, u32 x0, u32 x1, u32 y0, u32 y1, u32 gap, u32 (*out)[2], u32 max) {
  u32 n = 0, last = 0; int on = 0;
  for (u32 x = x0; x < x1; x++) if (ink(c, x, y0, y1)) {
    if (!on || x - last > gap) { if (n == max) { out[n - 1][1] = x + 1; last = x; continue; } out[n][0] = x; n++; on = 1; }
    out[n - 1][1] = x + 1; last = x;
  }
  return n;
}
IN int copyof(Image *o, Copy *c) {
  if (!whole(o)) return 0;
  u64 n = (u64)o->w * o->h; u8 *p = GET(4 * n, 16); if (!p) return 0;
  move(p, o->rgb, 3 * n); move(p + 3 * n, o->a, n); *c = (Copy){p, p + 3 * n, o->w, o->h}; n = (u64)(o->h > 6 ? 3 : 0) * o->w + o->w / 2; c->bg[0] = p[3 * n]; c->bg[1] = p[3 * n + 1]; c->bg[2] = p[3 * n + 2]; c->bg[3] = c->a[n]; return 1;
}
IN void wipe(Image *o, const Copy *c, float s, float x, float y, float w, float h) { // remet le fond uni du panneau
  u32 X = px(x, s), Y = px(y, s), W = px(w, s), H = px(h, s); if (X >= o->w) return; if (W > o->w - X) W = o->w - X;
  for (u32 j = Y; j < Y + H && j < o->h; j++) { u8 *q = o->rgb + 3 * ((u64)j * o->w + X), *a = o->a + (u64)j * o->w + X; for (u32 i = 0; i < W; i++, q += 3) { q[0] = c->bg[0]; q[1] = c->bg[1]; q[2] = c->bg[2]; a[i] = c->bg[3]; } }
}

// ---- Formes : boutons, jauges et interrupteurs deviennent bien ronds, comme dans le launcher.
void hud_rect(void *cv, const float *r, float rad, float stroke, float slant, u32 c1, u32 c2, u32 al) {
  slant = 0;
  if (rad > 0) { if (r[3] <= 46 && r[2] > 1.2f * r[3]) rad = r[3] * (r[3] > 30 ? .36f : .5f); else if (r[3] <= 26 && r[2] == r[3]) rad = r[3] * .5f; else rad = hi(rad, 9); }
  FN(void (void *, const float *, float, float, float, u32, u32, u32), 0x829ba0)(cv, r, rad, stroke, slant, c1, c2, al);
}
// ---- F9 : cadran rond et nom en haut à gauche, puis les chiffres. En complet, les jauges sont à droite.
#define DIAL 108
Layout *hud_layout(Layout *o, void *perf) {
  FN(Layout *(Layout *, void *), 0x10bbe10)(o, perf);
  Item *p = o->p; u64 n = o->n; float w = o->w, y = DIAL + 8, right = 16, top; u64 i, cutat = n;
  if (n < 2) return o;
  for (i = 0; i < n; i++) if (p[i].kind >= 6 && p[i].y > 200) { cutat = i; break; }
  p[0].x = 0; p[0].y = 74; p[0].w = 96; p[1].x = 4; p[1].y = 2; p[1].w = 304; // déplacés ensuite dans le cadran
  if (cutat == n) { // affichage simple : tout sur une petite carte
    for (i = 2; i < n; i++) if (p[i].kind == 3) { p[i].x = 110; p[i].y = 45; p[i].w = 210; } else { p[i].y = y; y += p[i].h + 8; }
    o->w = 320; o->h = y; return o;
  }
  top = p[cutat].y;
  for (i = cutat; i < n; i++) { p[i].x += w; p[i].y += 18 - top; right = hi(right, p[i].y + p[i].h); }
  y += 6;
  for (int k = 0; k < 3; k++) for (i = 2; i < cutat; i++) if ((k == 0) == (p[i].kind == 4) && (k == 1) == (p[i].kind == 3)) { p[i].y = y; y += p[i].h + 12; }
  o->w = 2 * w; o->h = hi(y, right + 16);
  return o;
}
Image *hud_perf(Image *o, void *perf, void *theme, float s, u32 op) {
  FN(Image *(Image *, void *, void *, float, u32), 0x10bbdb0)(o, perf, theme, s, op);
  Copy c; float fps = *(float *)((char *)perf + 0xa4);
  if (copyof(o, &c)) {
    u32 seg[3][2], y1 = px(44, s) < o->h ? px(44, s) : o->h, xe = px(316, s) < o->w ? px(316, s) : o->w, n = parts(&c, px(3, s), xe, 0, y1, px(5.5f, s), seg, 3);
    float W = o->w / s > 500 ? 316 : o->w / s;
    wipe(o, &c, s, 0, 0, W, 44); wipe(o, &c, s, 0, 0, 108, DIAL);
    float cx = 58 * s, cy = 58 * s, r1 = 43 * s, half = 3.6f * s, part = cl(fps > 0 ? fps / 120 : 0);
    for (u32 y = 0; y < px(DIAL, s) && y < o->h; y++) for (u32 x = 0; x < px(DIAL, s) && x < o->w; x++) {
      float dx = x + .5f - cx, dy = y + .5f - cy, d = __builtin_sqrtf(dx * dx + dy * dy), m = cl(half - __builtin_fabsf(d - r1) + .5f), k[3];
      if (m <= 0) continue;
      float ax = __builtin_fabsf(dx), ay = __builtin_fabsf(dy), q = lo(ax, ay) / hi(hi(ax, ay), .001f), t = q * (.9724f - .1919f * q * q) / 6.2832f; // angle en tours
      if (ax > ay) t = .25f - t; if (dy > 0) t = .5f - t; if (dx < 0) t = 1 - t;
      over(o, x, y, 255, 255, 255, m * .12f);
      float e = part > .995f ? 1 : cl((part - t) * 6.2832f * r1 + .5f);
      if (e > 0) { iris(t, k); over(o, x, y, k[0], k[1], k[2], m * e); }
    }
    for (u32 i = 0; i < n; i++) { // le nombre et « FPS » dans le cadran, le reste à droite du nom
      u32 x0 = seg[i][0], x1 = seg[i][1], top = y1, low = 0; int full = 1;
      for (u32 y = 0; y < y1; y++) for (u32 x = x0; x < x1; x++) { int v = c.rgb[3 * ((u64)y * c.w + x)]; if (v > 84) { if (y < top) top = y; low = y; } if (v > full) full = v; }
      float w = x1 - x0, h = low + 1.f - top, room = i == 2 ? W - 248 : 64, z = hi(1, hi(w / (room * s), i ? 0 : h / (27 * s))), tw = w / z, th = h / z;
      u32 X = i == 2 ? (u32)((W - 14) * s - tw) : (u32)(cx - tw * .5f), Y = i == 2 ? (u32)(26 * s - th * .5f) : i ? (u32)(cy + 14 * s) : (u32)(cy + 7 * s - th);
      for (u32 y = 0; y < (u32)(th + 1); y++) for (u32 x = 0; x < (u32)(tw + 1); x++) {
        float m = 0; for (u32 k = 0; k < 9; k++) { u32 u = x0 + (u32)((x + (k % 3 + .5f) / 3) * z), v = top + (u32)((y + (k / 3 + .5f) / 3) * z); m += u < x1 && v <= low ? c.rgb[3 * ((u64)v * c.w + u)] : c.bg[0]; }
        m = cl((m / 9 - c.bg[0]) / (full - c.bg[0])); if (m > 0 && X + x < o->w && Y + y < o->h) over(o, X + x, Y + y, full, full, full, m);
      }
    }
    FREE(c.rgb); sign(o, s, 122, 16, 21);
  }
  finish(o, s, 22, .72f); return o;
}
// ---- F10 : nom, onglets et explications à gauche, réglages à droite.
#define TALL 630
#define WIDE 1060
#define SIDE 322
#define ROW 34
#define ROW0 78
#define INFO (ROW0 + 5 * ROW + 6)
#define FOOT 578
#define PLAIN(m) (*(long long *)((char *)(m) + 0x100) == -1)
// Une seule table pour le dessin et pour la souris : ce qui est affiché est toujours ce qui est cliqué.
typedef struct { float sx, sy, w, h, dx, dy; } Piece;
typedef struct { u32 ok, lock, tabs, pad; float tab[5], shut0, shut1, info; } Memo;
#define MEMO ((Memo *)(base() + 0x503bec0))
IN u32 pieces(const Memo *k, Piece *p) {
  float cw = k->shut1 - k->shut0;
  p[0] = (Piece){12, 114, 722, 464, SIDE + 4, 92};             // réglages
  p[1] = (Piece){734, k->info, 314, FOOT - INFO, 4, INFO};      // explications et mémoire vidéo
  p[2] = (Piece){k->shut0 - 6, 6, cw + 12, 48, 1030 - cw, 21};   // fermer
  p[3] = (Piece){0, FOOT, WIDE, TALL - FOOT, 0, FOOT};          // aide des touches
  p[4] = (Piece){14, 60, 380, 52, SIDE + 6, 21};                 // préparation des shaders
  p[5] = (Piece){880, 60, 164, 52, 1036 - cw - 36 - 164, 21};    // images par seconde
  return 6;
}
Image *hud_menu(Image *o, void *menu, void *theme, float s, u32 op) {
  FN(Image *(Image *, void *, void *, float, u32), 0x10cb480)(o, menu, theme, s, op);
  Copy c; Memo *k = MEMO; u32 seg[6][2], n = 0; int good = 0;
  if (PLAIN(menu) && o->w >= px(1048, s) && o->h >= px(TALL - 2, s) && o->h <= px(TALL + 2, s) && copyof(o, &c)) {
    n = parts(&c, px(62, s), o->w, px(10, s), px(48, s), px(12, s), seg, 6);
    if (n == 6) {
      for (u32 i = 0; i < 5; i++) k->tab[i] = (seg[i][0] + seg[i][1]) * .5f / s;
      k->shut0 = seg[5][0] / s; k->shut1 = seg[5][1] / s;
      u32 low = 0; // si l’explication est longue, la mémoire vidéo laisse sa place
      for (u32 y = px(FOOT - 3, s); y > px(200, s) && !low; y--) for (u32 x = px(745, s); x < px(1040, s); x++) if (c.rgb[3 * ((u64)y * c.w + x)] > 60) { low = y; break; }
      k->info = low / s + 16 > 122 + (FOOT - INFO) ? 200 : 122;
      Piece p[6]; pieces(k, p); wipe(o, &c, s, 0, 0, WIDE + 8, TALL + 8);
      for (int i = 5; i >= 0; i--) paste(o, &c, s, p[i].sx, p[i].sy, p[i].w, p[i].h, p[i].dx, p[i].dy);
      for (u32 i = 0; i < 5; i++) {
        u32 x0 = seg[i][0], x1 = seg[i][1], mid = px(29, s); const u8 *q = c.rgb + 3 * ((u64)mid * c.w + x0 + px(5, s));
        float y = ROW0 + i * ROW; int on = q[0] > 150 && q[2] < 110 && q[0] > q[2] + 90;
        if (!on) { paste(o, &c, s, x0 / s, 14, (x1 - x0) / s + 1, 30, 30, y + 2); continue; }
        u32 bx = px(14, s), by = px(y + 1, s), bw = px(294, s), bh = px(ROW - 2, s), tx = x0; // onglet choisi : blanc, texte noir
        for (u32 x = x0 + px(5, s); x + px(4, s) < x1 && tx == x0; x++) for (u32 v = px(20, s); v < px(38, s); v++) if (c.rgb[3 * ((u64)v * c.w + x) + 2] > 170) { tx = x; break; }
        for (u32 v = 0; v < bh; v++) for (u32 x = 0; x < bw; x++) {
          float m = 0; u32 fx = tx + x - px(16, s), fy = px(14, s) + v - (bh - px(30, s)) / 2;
          if (x >= px(12, s) && fx >= x0 && fx + px(4, s) < x1 && fy < px(46, s)) m = cl((c.rgb[3 * ((u64)fy * c.w + fx) + 2] - 60) / 180.f);
          over(o, bx + x, by + v, 255 - 244 * m, 255 - 244 * m, 255 - 242 * m, corner(x + .5f, v + .5f, bw, bh, 11 * s));
        }
      }
      for (u32 y = px(0, s); y < px(FOOT, s); y++) over(o, px(SIDE, s), y, 255, 255, 255, .09f);
      sign(o, s, 26, 27, 32); good = 1;
    }
    FREE(c.rgb);
  }
  k->ok = good; finish(o, s, 26, .85f); return o;
}
Image *hud_notice(Image *o, void *cv) {
  float s = *(float *)((char *)cv + 0x40);
  FN(Image *(Image *, void *), 0x2e0930)(o, cv); finish(o, s, 18, .72f); return o;
}
// La souris lit la même table que le dessin. Pendant un glissement, elle reste dans le morceau où il a commencé.
void hud_point(float *q) {
  Memo *k = MEMO; float x = q[0], y = q[1]; Piece p[6]; u32 n, i, hit = 0;
  if (!k->ok || !PLAIN(base() + 0x26c9a40)) { k->lock = 0; return; }
  n = pieces(k, p);
  int down = ((*FN(short (*)(int), 0x12d2d48))(1) | (*FN(short (*)(int), 0x12d2d48))(2)) < 0;
  if (down && k->lock) hit = k->lock;
  else {
    for (i = 0; i < n && !hit; i++) if (x >= p[i].dx && x < p[i].dx + p[i].w && y >= p[i].dy && y < p[i].dy + p[i].h) hit = i + 1;
    if (x >= 8 && x < SIDE - 6 && y >= ROW0 && y < ROW0 + 5 * ROW) hit = 10 + (u32)((y - ROW0) / ROW);
    k->lock = hit;
  }
  if (hit >= 10) { q[0] = k->tab[hit - 10]; q[1] = 29; }
  else if (hit) { q[0] = x - p[hit - 1].dx + p[hit - 1].sx; q[1] = y - p[hit - 1].dy + p[hit - 1].sy; }
  else if (x >= 0 && x < WIDE && y >= 0 && y < TALL) { q[0] = 600; q[1] = 86; } // zone vide
}
__asm__(".text\n.globl hud_mouse\n.def hud_mouse; .scl 2; .type 32; .endef\n.seh_proc hud_mouse\nhud_mouse:\n sub $0x88,%rsp\n.seh_stackalloc 0x88\n.seh_endprologue\n"
  " vdivps %xmm1,%xmm0,%xmm6\n mov %rax,0x60(%rsp)\n mov %rcx,0x68(%rsp)\n mov %r8,0x70(%rsp)\n mov %r9,0x78(%rsp)\n mov %r10,0x50(%rsp)\n mov %r11,0x58(%rsp)\n vmovups %xmm6,0x40(%rsp)\n vmovups %xmm8,0x30(%rsp)\n lea 0x40(%rsp),%rcx\n call hud_point\n"
  " vmovups 0x40(%rsp),%xmm6\n vmovups 0x30(%rsp),%xmm8\n mov 0x60(%rsp),%rax\n mov 0x68(%rsp),%rcx\n mov 0x70(%rsp),%r8\n mov 0x78(%rsp),%r9\n mov 0x50(%rsp),%r10\n mov 0x58(%rsp),%r11\n add $0x88,%rsp\n test %r15d,%r15d\n sete %dl\n ret\n.seh_endproc\n");
int _fltused;
