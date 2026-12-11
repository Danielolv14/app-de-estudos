# Trilha do vídeo do App de Estudos: house leve a 120 BPM, composta por código (sem samples de ninguém).
# Linha do tempo (casa com o vídeo): 0-2 s capa (subida), 2-32 s app em 1,5x (15 compassos), 32-35 s capa final.
import sys
import wave

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100
BEAT = 0.5          # 120 BPM
BAR = 4 * BEAT
S16 = BEAT / 4
INTRO = 2.0
MAIN_BARS = 15
MAIN_END = INTRO + MAIN_BARS * BAR   # 32.0
TOTAL = 35.0
N = int(TOTAL * SR)
rng = np.random.default_rng(14)


def bus():
    return np.zeros((N, 2))


drums, bass, chords, pads, arp, fx = bus(), bus(), bus(), bus(), bus(), bus()
rev_send, dly_send = bus(), bus()
kicks = []


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def tempo(dur):
    return np.arange(int(dur * SR)) / SR


def lp(x, fc, order=2):
    return sosfilt(butter(order, fc, 'low', fs=SR, output='sos'), x, axis=0)


def hp(x, fc, order=2):
    return sosfilt(butter(order, fc, 'high', fs=SR, output='sos'), x, axis=0)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x, axis=0)


def estereo(x, pan=0.0):
    if x.ndim == 2:
        return x
    a = (pan + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], axis=1) * np.sqrt(2)


def add(buf, x, t0, pan=0.0, gain=1.0, send=None, amt=0.0):
    i0 = int(round(t0 * SR))
    if i0 >= N:
        return
    x2 = estereo(x, pan)
    i1 = min(N, i0 + len(x2))
    buf[i0:i1] += gain * x2[: i1 - i0]
    if send is not None:
        send[i0:i1] += gain * amt * x2[: i1 - i0]


def saw(f, dur, ph=None):
    """Dente de serra sem aliasing (soma de harmônicos até perto de Nyquist)."""
    t = tempo(dur)
    ph = rng.uniform(0, 2 * np.pi) if ph is None else ph
    y = np.zeros_like(t)
    for k in range(1, int(min(60, (SR * 0.45) // f)) + 1):
        y += np.sin(2 * np.pi * k * f * t + k * ph) / k
    return y * (2 / np.pi)


def suavizar_fim(y, ms=15):
    n = min(len(y), int(SR * ms / 1000))
    y[-n:] *= np.linspace(1, 0, n)[:, None] if y.ndim == 2 else np.linspace(1, 0, n)
    return y


# ---------------- Instrumentos ----------------
def kick():
    t = tempo(0.45)
    f = 54 + 120 * np.exp(-t / 0.03)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.15)
    clique = hp(rng.standard_normal(len(t)), 2500) * np.exp(-t / 0.005) * 0.4
    y = np.tanh(1.7 * (y + clique)) / np.tanh(1.7)
    return suavizar_fim(y)


def clap():
    t = tempo(0.4)
    ruido = bp(rng.standard_normal(len(t)), 900, 2800)
    e = np.zeros_like(t)
    for off in (0.0, 0.010, 0.021):
        m = t >= off
        e[m] += np.exp(-(t[m] - off) / 0.0055)
    m = t >= 0.021
    e[m] += 0.55 * np.exp(-(t[m] - 0.021) / 0.075)
    y = ruido * e
    return suavizar_fim(y / np.abs(y).max())


def chimbal(decay):
    t = tempo(decay * 7)
    y = hp(rng.standard_normal(len(t)), 7500, 4) * np.exp(-t / decay)
    return suavizar_fim(y / np.abs(y).max())


def prato():
    t = tempo(2.2)
    y = np.stack([hp(rng.standard_normal(len(t)), 3800, 2) for _ in range(2)], axis=1)
    y *= np.exp(-t / 0.75)[:, None]
    return suavizar_fim(y / np.abs(y).max())


def nota_baixo(m, dur=0.21):
    f = midi(m)
    t = tempo(dur)
    y = 0.8 * saw(f, dur, 0.0) + 0.45 * np.sin(2 * np.pi * f * t)
    brilho = np.exp(-t / 0.06)
    y = lp(y, 650) * (1 - brilho) + lp(y, 2400) * brilho
    y *= np.minimum(1, t / 0.004) * np.exp(-t / 0.2)
    return suavizar_fim(y)


def stab(notas, dur=0.42):
    t = tempo(dur)
    out = np.zeros((len(t), 2))
    for m in notas:
        for desafina, pan in ((-0.11, -0.65), (0.0, 0.0), (0.11, 0.65)):
            out += estereo(saw(midi(m) * 2 ** (desafina / 12), dur), pan)
    abre = np.exp(-t / 0.07)[:, None]
    y = lp(out, 900) * (1 - abre) + lp(out, 5200) * abre
    y *= (np.minimum(1, t / 0.003) * np.exp(-t / 0.15))[:, None]
    return suavizar_fim(y / np.abs(y).max())


def pad(notas, dur, ataque, corte_de, corte_ate, decai=None):
    t = tempo(dur)
    out = np.zeros((len(t), 2))
    for m in notas:
        for desafina, pan in ((-0.09, -0.8), (0.0, 0.0), (0.09, 0.8)):
            out += estereo(saw(midi(m) * 2 ** (desafina / 12), dur), pan)
    rampa = np.linspace(0, 1, len(t))[:, None] ** 1.5
    y = lp(out, corte_de) * (1 - rampa) + lp(out, corte_ate) * rampa
    e = np.minimum(1, t / ataque)
    if decai:
        e = e * np.exp(-t / decai)
    y *= e[:, None]
    return suavizar_fim(y / np.abs(y).max(), 60)


def pluck(m, dur=0.3):
    f = midi(m)
    t = tempo(dur)
    y = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(6 * np.pi * f * t)
    y *= np.minimum(1, t / 0.002) * np.exp(-t / 0.075)
    return suavizar_fim(y / np.abs(y).max())


def subida(dur):
    t = tempo(dur)
    x = rng.standard_normal((len(t), 2))
    r = (t / dur)[:, None]
    y = lp(x, 900) * (1 - r) + hp(x, 2200) * r
    y *= (r ** 2.2)
    varre = np.sin(2 * np.pi * np.cumsum(220 + 900 * (t / dur) ** 2) / SR) * (t / dur) ** 2 * 0.25
    y += estereo(varre)
    return suavizar_fim(y / np.abs(y).max(), 5)


def virada(t0, dur, ganho):
    """Palmas em colcheias e depois semicolcheias, subindo de volume, até t0 + dur."""
    passos = [(t0 + i * BEAT / 2, 0.35 + 0.25 * i / 2) for i in range(int(dur / 2 / (BEAT / 2)))]
    meio = t0 + dur / 2
    passos += [(meio + i * S16, 0.6 + 0.4 * i / (dur / 2 / S16)) for i in range(int(dur / 2 / S16))]
    for tk, g in passos:
        add(fx, CLAP, tk, pan=0.0, gain=ganho * g, send=rev_send, amt=0.3)


KICK, CLAP = kick(), clap()
HAT_F, HAT_A = chimbal(0.028), chimbal(0.11)
PRATO = prato()


def bater_kick(tk, ganho=1.0):
    add(drums, KICK, tk, gain=0.42 * ganho)
    kicks.append(tk)


# ---------------- Harmonia ----------------
# Fmaj7 - G6 - Em7 - Am7 (IV - V - iii - vi em Dó maior); o fim resolve em Cmaj9.
PROG = [([53, 57, 60, 64], 41), ([55, 59, 62, 64], 43), ([52, 55, 59, 62], 40), ([57, 60, 64, 67], 45)]
STABS = [stab([m + 12 for m in n]) for n, _ in PROG]
BAIXO = {r: nota_baixo(r) for _, r in PROG}
BAIXO_OITAVA = {r: nota_baixo(r + 12, 0.12) for _, r in PROG}
PLUCKS = {}

# ---------------- Introdução (capa): pad abrindo, subida e virada até a entrada ----------------
add(pads, pad([57, 60, 64, 67], INTRO + 0.05, 0.25, 350, 3200), 0.0, gain=0.38, send=rev_send, amt=0.35)
add(fx, subida(INTRO), 0.0, gain=0.22)
virada(1.0, 1.0, 0.32)

# ---------------- Parte principal (app em 1,5x) ----------------
TRESILLO = [0, 3, 6, 8, 11, 14]
for b in range(MAIN_BARS):
    tb = INTRO + b * BAR
    notas, raiz = PROG[b % 4]
    ultimo = b == MAIN_BARS - 1
    corte = 8 if ultimo else 16          # no último compasso a batida para na metade (vira a subida do fim)
    for p in range(corte):
        tp = tb + p * S16
        if p % 4 == 0:
            bater_kick(tp)
        if p in (4, 12):
            add(drums, CLAP, tp, gain=0.5, send=rev_send, amt=0.22)
        if p % 4 == 2:
            if b >= 4:
                add(drums, HAT_A, tp, pan=0.15, gain=0.24)
            else:
                add(drums, HAT_F, tp, pan=0.15, gain=0.22)
        elif b >= 4 and p % 2 == 1:
            add(drums, HAT_F, tp, pan=-0.2, gain=0.11 if p % 4 == 1 else 0.14)
        if p % 4 == 2:
            add(bass, BAIXO[raiz], tp, gain=0.36)
        if p == 15:
            add(bass, BAIXO_OITAVA[raiz], tp, gain=0.24)
        if p in TRESILLO:
            add(chords, STABS[b % 4], tp, gain=0.62 if p in (0, 8) else 0.5, send=rev_send, amt=0.3)
        if 4 <= b <= 13:
            ordem = [0, 1, 2, 3, 2, 1, 2, 3]
            m = notas[ordem[p % 8]] + 24
            if m not in PLUCKS:
                PLUCKS[m] = pluck(m)
            add(arp, PLUCKS[m], tp, pan=-0.3 if p % 2 else 0.3, gain=0.2 + (0.05 if p % 4 == 0 else 0),
                send=dly_send, amt=0.55)
    if 8 <= b <= 13:   # camada de cima para a parte da aula e do simulado
        add(pads, pad([n + 12 for n in notas], BAR, 0.08, 1800, 2600), tb, gain=0.16, send=rev_send, amt=0.4)
    if b in (0, 8):
        add(fx, PRATO, tb, gain=0.22, send=rev_send, amt=0.25)
    if ultimo:
        add(pads, pad([n + 12 for n in notas], BAR / 2 + 0.05, 0.05, 500, 4200), tb + BAR / 2, gain=0.4, send=rev_send, amt=0.4)
        add(fx, subida(BAR / 2), tb + BAR / 2, gain=0.24)
        virada(tb + BAR / 2, BAR / 2, 0.34)

# ---------------- Final (capa): impacto e Cmaj9 se apagando ----------------
bater_kick(MAIN_END)
add(fx, PRATO, MAIN_END, gain=0.3, send=rev_send, amt=0.35)
add(pads, pad([52, 55, 59, 62, 64], TOTAL - MAIN_END, 0.01, 4200, 1200, decai=1.1), MAIN_END, gain=0.5,
    send=rev_send, amt=0.45)
t = tempo(TOTAL - MAIN_END)
add(bass, suavizar_fim(np.sin(2 * np.pi * midi(36) * t) * np.minimum(1, t / 0.005) * np.exp(-t / 0.7)), MAIN_END,
    gain=0.35)

# ---------------- Mixagem ----------------
# Compressão de sidechain: o que é tonal "respira" a cada bumbo.
sc = np.ones(N)
td = tempo(0.4)
curva = 1 - 0.55 * np.exp(-td / 0.11) * np.minimum(1, td / 0.004 + 0.6)
for tk in kicks:
    i0 = int(round(tk * SR))
    i1 = min(N, i0 + len(curva))
    sc[i0:i1] = np.minimum(sc[i0:i1], curva[: i1 - i0])
sc = sc[:, None]
sc_baixo = 1 - (1 - sc) * 0.5

# Delay pingue-pongue (colcheia pontuada) e reverb de sala grande.
atraso = int(0.375 * SR)
dly = np.zeros_like(dly_send)
eco = dly_send.copy()
for k in range(1, 5):
    eco = lp(eco, 3500, 1) * 0.42
    lado = (k % 2)
    dly[atraso * k:, lado] += eco[: N - atraso * k, 0] + eco[: N - atraso * k, 1]

tir = tempo(2.2)
ir = np.stack([rng.standard_normal(len(tir)) for _ in range(2)], axis=1) * np.exp(-tir / 0.5)[:, None]
ir = lp(ir, 5500)
ir[: int(0.018 * SR)] = 0
ir /= np.sqrt((ir ** 2).sum(axis=0))
rev = np.stack([fftconvolve(rev_send[:, c], ir[:, c])[:N] for c in range(2)], axis=1)

mix = (drums + fx * 1.4 + bass * sc_baixo + (chords * 2.0 + pads * 1.6 + arp * 1.6 + dly * 0.9 + rev * 0.8) * sc)
_r = lambda b: 20*np.log10(np.sqrt((b[int(4*SR):int(30*SR)]**2).mean())+1e-9)
print('rms dB  bumbo/palmas/chimbal', round(_r(drums),1), ' baixo', round(_r(bass*sc_baixo),1), ' acordes', round(_r(chords*2.0*sc),1), ' pads', round(_r(pads*1.6*sc),1), ' arp', round(_r(arp*1.6*sc),1), ' delay', round(_r(dly*0.6*sc),1), ' reverb', round(_r(rev*0.55*sc),1), ' fx', round(_r(fx),1))
mix = hp(mix, 28, 2)
mix /= np.abs(mix).max()
mix = np.tanh(1.35 * mix) / np.tanh(1.35)          # saturação leve no master
ti = tempo(TOTAL)
mix *= np.minimum(1, ti / 0.01)[:, None]
fim = ti > TOTAL - 0.9
mix[fim] *= np.linspace(1, 0, fim.sum())[:, None] ** 1.5
mix *= 0.89 / np.abs(mix).max()

saida = sys.argv[1] if len(sys.argv) > 1 else 'musica.wav'
with wave.open(saida, 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print('ok', saida, f'{TOTAL:.1f}s', 'kicks', len(kicks))
