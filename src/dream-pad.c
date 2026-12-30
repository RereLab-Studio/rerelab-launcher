// Manettes Xbox et PlayStation : applique les réglages du launcher à chaque lecture, avant que le jeu ne la voie.
// Réglages dans la variable DREAM_PAD. Sans elle, rien ne change.
typedef unsigned int u32; typedef unsigned short u16; typedef unsigned long long u64;
typedef struct { u32 buttons; float lt, rt, x[4]; } Pad;
typedef struct { u32 some; Pad pad; u32 more; } Reading;
__asm__(".text\n.globl blob\nblob: .byte 0x5a\n");
extern const char blob[] __asm__("blob");
static inline u64 base(void) { u64 a = (u64)blob; __asm__("" : "+r"(a)); return a - BLOB_RVA; }
typedef Reading *(*Read)(Reading *, void *, u64); typedef u32 (*Env)(const u16 *, u16 *, u32);
static const u16 NAME[] = {'D','R','E','A','M','_','P','A','D',0};
// A B X Y, LB RB, vue menu, L3 R3, haut bas gauche droite
static const u16 BITS[14] = {4,8,16,32,0x400,0x800,2,1,0x1000,0x2000,0x40,0x80,0x100,0x200};
#define N 22
// 16 lettres (14 touches, LT, RT), échange des sticks, inversion verticale gauche et droite, zones mortes gauche et droite, seuil des gâchettes
static void dead(float *p, u32 level) {
  float d = level * .02f, m = __builtin_sqrtf(p[0] * p[0] + p[1] * p[1]), k;
  if (!level || level > 20) return;
  k = m <= d ? 0.f : (m - d) / ((1.f - d) * m);
  for (int i = 0; i < 2; i++) { float v = p[i] * k; p[i] = v > 1.f ? 1.f : v < -1.f ? -1.f : v; }
}
__attribute__((noinline)) void pad_fix(Pad *s) {
  u16 c[N + 6];
  if ((*(Env volatile *)(base() + 0x12d2240))(NAME, c, N + 6) != N) return;
  u32 in = s->buttons, out = in & ~0x3fffu; float lt = 0, rt = 0, limit = (c[21] - 'a') * .1f;
  for (u32 i = 0; i < 16; i++) {
    float v = i < 14 ? (in & BITS[i] ? 1.f : 0.f) : i == 14 ? s->lt : s->rt; u32 to = c[i] - 'a';
    if (!(v > 0) || to > 15) continue;
    if (to == 14) { if (v > lt) lt = v; } else if (to == 15) { if (v > rt) rt = v; } else if (v > limit) out |= BITS[to];
  }
  s->buttons = out; s->lt = lt; s->rt = rt;
  if (c[16] == '1') for (int i = 0; i < 2; i++) { float t = s->x[i]; s->x[i] = s->x[i + 2]; s->x[i + 2] = t; }
  dead(s->x, c[19] - 'a'); dead(s->x + 2, c[20] - 'a');
  for (int i = 0; i < 2; i++) if (c[17 + i] == '1') s->x[1 + 2 * i] = -s->x[1 + 2 * i];
}
static inline Reading *after(u32 rva, Reading *r, void *self, u64 slot) {
  Read f = (Read)(base() + rva); __asm__("" : "+r"(f));
  r = f(r, self, slot); if (r->some == 1) pad_fix(&r->pad); return r;
}
Reading *pad_xinput(Reading *r, void *self, u64 slot) { return after(0x107aa10, r, self, slot); }
Reading *pad_sdl(Reading *r, void *self, u64 slot) { return after(0x2cd4c0, r, self, slot); }
// Liste des manettes PlayStation : appelé juste après l'ajout de l'une d'elles.
__asm__(".text\n.globl pad_sony\n.def pad_sony; .scl 2; .type 32; .endef\n.seh_proc pad_sony\npad_sony:\n sub $0x38,%rsp\n.seh_stackalloc 0x38\n.seh_endprologue\n"
  " mov %r8,0x20(%rsp)\n mov %r9,0x28(%rsp)\n lea 8(%rax,%rcx,8),%rcx\n call pad_fix\n mov 0x20(%rsp),%r8\n mov 0x28(%rsp),%r9\n inc %r8\n mov %r8,0x3c8(%rbp)\n add $0x38,%rsp\n ret\n.seh_endproc\n");
int _fltused;
