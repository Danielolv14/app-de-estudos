# Trilha do vídeo do App de Estudos (versão com dados fictícios): jazz em swing composto por código, sem samples
# de ninguém. Trio de Rhodes, contrabaixo andando e bateria de vassourinha, com vibrafone na melodia.
# 90 BPM: 1 compasso = 2,667 s. Compasso 0 = capa (introdução); compassos 1 a 25 = o app (66,7 s);
# em 69,33 s entra o acorde final junto com a capa do fim, soando até 73 s.
import sys
import wave

import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

SR = 44100
BEAT = 60 / 90
BAR = 4 * BEAT
SW = 0.64                 # colcheia de contratempo no swing (0,5 = reto, 0,667 = tercina)
FINAL = 26 * BAR          # 69,333 s
TOTAL = 73.0
N = int(TOTAL * SR)
rng = np.random.default_rng(31)


def bus():
    return np.zeros((N, 2))


rhodes_b, baixo_b, vibes_b, bat_b, rev_send = bus(), bus(), bus(), bus(), bus()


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


def add(buf, x, t0, pan=0.0, gain=1.0, amt=0.0):
    i0 = int(round(t0 * SR))
    if i0 >= N or i0 < 0:
        return
    x2 = estereo(x, pan)
    i1 = min(N, i0 + len(x2))
    buf[i0:i1] += gain * x2[: i1 - i0]
    if amt:
        rev_send[i0:i1] += gain * amt * x2[: i1 - i0]


def suavizar_fim(y, ms=15):
    n = min(len(y), int(SR * ms / 1000))
    y[-n:] *= np.linspace(1, 0, n)
    return y


def quando(compasso, tempo_no_compasso):
    """Segundo de um ponto do compasso, com um tiquinho de imprecisão humana."""
    return compasso * BAR + tempo_no_compasso * BEAT + rng.normal(0, 0.005)


# ---------------- Instrumentos ----------------
def rhodes(m, dur, vel):
    """Piano elétrico por FM: corpo 1:1 e o 'tine' (razão 14) que dá o brilho do ataque."""
    f = midi(m)
    t = tempo(dur + 0.3)
    i1 = (0.35 + 1.8 * vel) * np.exp(-t / 0.5) + 0.45
    corpo = np.sin(2 * np.pi * f * t + i1 * np.sin(2 * np.pi * f * t))
    i2 = 2.0 * vel * np.exp(-t / 0.035)
    tine = np.sin(2 * np.pi * f * t + i2 * np.sin(2 * np.pi * 14 * f * t)) * np.exp(-t / 0.22) * 0.2 * vel
    tau = 1.7 * (262 / f) ** 0.35
    env = np.minimum(1, t / 0.003) * np.exp(-t / tau)
    solta = np.where(t > dur, np.exp(-(t - dur) / 0.07), 1.0)
    return suavizar_fim((corpo + tine) * env * solta * vel)


def baixo(m, dur, vel):
    """Contrabaixo: corda dedilhada (Karplus-Strong) mais a fundamental para dar corpo."""
    f = midi(m)
    l0 = int(round(SR / f - 0.5))
    g = 10 ** (-3 / (1.1 * f))
    n = int((dur + 0.12) * SR)
    x = np.zeros(n)
    x[:l0] = lp(rng.standard_normal(l0), 1400) * np.hanning(l0)
    a = np.zeros(l0 + 2)
    a[0], a[l0], a[l0 + 1] = 1.0, -0.5 * g, -0.5 * g
    corda = lp(lfilter([1.0], a, x), 1900)
    corda /= np.abs(corda).max() + 1e-9
    t = np.arange(n) / SR
    fund = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.8)
    baque = lp(rng.standard_normal(n), 220) * np.exp(-t / 0.018)
    baque /= np.abs(baque).max() + 1e-9
    y = 0.75 * corda + 0.55 * fund + 0.25 * baque
    y *= np.minimum(1, t / 0.004) * np.where(t > dur, np.exp(-(t - dur) / 0.035), 1.0)
    return suavizar_fim(y * vel)


def vibrafone(m, dur, vel):
    f = midi(m)
    t = tempo(dur + 1.0)
    y = np.sin(2 * np.pi * f * t) * np.exp(-t / 2.0)
    y += 0.28 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t / 0.45)
    y += 0.07 * np.sin(2 * np.pi * 10 * f * t) * np.exp(-t / 0.07)
    golpe = lp(rng.standard_normal(len(t)), 3000) * np.exp(-t / 0.004)
    y = (y + 0.12 * golpe / (np.abs(golpe).max() + 1e-9)) * np.minimum(1, t / 0.002)
    y *= 1 - 0.25 * (0.5 + 0.5 * np.sin(2 * np.pi * 5.2 * t))          # motor do vibrafone
    y *= np.where(t > dur + 0.35, np.exp(-(t - dur - 0.35) / 0.15), 1.0)
    return suavizar_fim(y * vel)


def prato_conducao():
    t = tempo(1.8)
    y = np.zeros_like(t)
    for fr in np.exp(rng.uniform(np.log(2600), np.log(9500), 48)):
        y += np.sin(2 * np.pi * fr * t + rng.uniform(0, 2 * np.pi)) * np.exp(-t / rng.uniform(0.3, 1.0)) * rng.uniform(0.3, 1)
    y /= np.abs(y).max()
    y += hp(rng.standard_normal(len(t)), 5000) * np.exp(-t / 0.22) * 0.45
    y += hp(rng.standard_normal(len(t)), 3000) * np.exp(-t / 0.004) * 0.8
    y = hp(y, 1800)
    return suavizar_fim(y / np.abs(y).max(), 40)


def vassoura(dec):
    t = tempo(dec * 6)
    y = bp(rng.standard_normal(len(t)), 1200, 7000) * np.exp(-t / dec) * np.minimum(1, t / 0.004)
    return suavizar_fim(y / np.abs(y).max())


def chimbal_pe():
    t = tempo(0.15)
    y = bp(rng.standard_normal(len(t)), 3000, 9000) * np.exp(-t / 0.018)
    return suavizar_fim(y / np.abs(y).max())


def bumbo():
    t = tempo(0.32)
    f = 52 + 40 * np.exp(-t / 0.02)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12)
    return suavizar_fim(y / np.abs(y).max())


def giro_vassoura(dur, ganho_ini=1.0, ganho_fim=1.0):
    """O 'chiado' contínuo da vassourinha girando na caixa, pulsando a cada tempo."""
    t = tempo(dur)
    ruido = bp(rng.standard_normal(len(t)), 2000, 6500)
    ruido /= np.abs(ruido).max()
    fase = (t / BEAT) % 1
    pulso = 0.45 + 0.55 * np.sin(np.pi * fase) ** 2
    rampa = np.linspace(ganho_ini, ganho_fim, len(t))
    return suavizar_fim(ruido * pulso * rampa, 30)


RIDES = [prato_conducao() for _ in range(3)]
TAPS = [vassoura(0.08) for _ in range(3)]
PE, BUMBO = chimbal_pe(), bumbo()

# ---------------- Harmonia (Dó maior) ----------------
# nome: (raiz do baixo, terça, quinta, sétima em semitons, vozes do Rhodes sem a raiz)
AC = {
    'Dm9': (38, 3, 7, 10, [53, 57, 60, 64]),
    'G13': (43, 4, 7, 10, [53, 57, 59, 64]),
    'Cmaj9': (36, 4, 7, 11, [52, 55, 59, 62]),
    'A7b13': (45, 4, 7, 10, [55, 59, 61, 65]),
    'Em9': (40, 3, 7, 10, [55, 59, 62, 66]),
    'A7': (45, 4, 7, 10, [55, 59, 61, 64]),
    'Fmaj9': (41, 4, 7, 11, [52, 55, 57, 60]),
    'Fm9': (41, 3, 7, 10, [51, 55, 56, 60]),
    'Bb13': (46, 4, 7, 10, [50, 55, 56, 60]),
    'A7alt': (45, 4, 7, 10, [55, 58, 61, 65]),
    'Am9': (45, 3, 7, 10, [55, 59, 60, 64]),
}
A = [['Dm9'], ['G13'], ['Cmaj9'], ['A7b13'], ['Dm9'], ['G13'], ['Em9', 'A7'], ['Dm9', 'G13']]
B = [['Fmaj9'], ['Fm9', 'Bb13'], ['Em9'], ['A7alt'], ['Dm9'], ['G13'], ['Cmaj9', 'Am9'], ['Dm9', 'G13']]
A2 = A[:7] + [['Em9', 'A7b13']]
FORMA = {}
for i, c in enumerate(A + B + A2 + [['Dm9', 'G13']]):
    FORMA[i + 1] = c          # compassos 1 a 25

# Melodia do vibrafone: (tempo no compasso, nota, duração em tempos). 0,667 vira o contratempo do swing.
MEL_A = [
    [(0.667, 74, 0.33), (1, 77, 0.67), (1.667, 76, 0.33), (2, 72, 2)],
    [(0.667, 71, 0.33), (1, 74, 0.67), (1.667, 76, 1.33), (3, 77, 1)],
    [(0, 76, 1.5), (1.667, 74, 0.33), (2, 71, 2)],
    [(0.667, 73, 0.33), (1, 76, 0.67), (1.667, 77, 0.33), (2, 79, 2)],
    [(0, 81, 0.67), (0.667, 79, 0.33), (1, 77, 0.67), (1.667, 76, 0.33), (2, 74, 2)],
    [(0.667, 77, 0.33), (1, 76, 1), (2, 74, 0.67), (2.667, 71, 1.33)],
    [(0, 71, 1), (1, 67, 1), (2, 73, 0.67), (2.667, 76, 1.33)],
    [(0, 77, 1), (1, 76, 1), (2, 74, 0.67), (2.667, 71, 1.33)],
]
MEL_B = [
    [(0, 79, 1.5), (1.667, 76, 0.33), (2, 72, 2)],
    [(0, 80, 1.5), (1.667, 79, 0.33), (2, 77, 1), (3, 74, 1)],
    [(0, 78, 1.5), (1.667, 76, 0.33), (2, 71, 2)],
    [(0.667, 70, 0.33), (1, 73, 0.67), (1.667, 77, 2.33)],
    [(0, 76, 1), (1, 77, 0.67), (1.667, 81, 2.33)],
    [(0.667, 79, 0.33), (1, 77, 0.67), (1.667, 76, 0.33), (2, 74, 2)],
    [(0, 71, 1), (1, 72, 1), (2, 76, 1), (3, 71, 1)],
    [(0, 72, 1), (1, 74, 0.67), (1.667, 77, 0.33), (2, 76, 2)],
]
MEL_A2 = MEL_A[:7] + [[(0, 78, 1), (1, 76, 1), (2, 77, 0.67), (2.667, 73, 1.33)]]
MELODIA = {}
for i, frase in enumerate(MEL_B + MEL_A2 + [[(0, 77, 1), (1, 76, 0.67), (1.667, 74, 0.33), (2, 71, 1), (3, 74, 1)]]):
    MELODIA[i + 9] = frase    # a melodia entra no compasso 9 (parte B)


def swing(p):
    base = int(p)
    return base + SW if abs(p - base - 0.667) < 0.01 else p


def perto(raiz, ref, lo=33, hi=50):
    """A oitava da raiz mais perto da nota anterior, dentro da extensão do contrabaixo."""
    opcoes = [raiz + 12 * k for k in range(-3, 4) if lo <= raiz + 12 * k <= hi]
    return min(opcoes, key=lambda x: abs(x - ref))


def tocar_acorde(nome, t0, dur, vel):
    vozes = AC[nome][4]
    for k, m in enumerate(vozes):
        add(rhodes_b, rhodes(m, dur, vel * rng.uniform(0.9, 1.0)), t0 + k * rng.uniform(0.004, 0.012),
            pan=-0.35 + 0.7 * k / (len(vozes) - 1), gain=0.32, amt=0.22)


PADROES_1 = [
    [(0, 1.4, 0.9), (2 + SW, 1.2, 0.75)],
    [(0, 0.55, 0.85), (1 + SW, 2.0, 0.8)],
    [(0, 2.6, 0.85), (3 + SW, 0.3, 0.6)],
    [(SW, 1.2, 0.8), (2, 1.6, 0.8)],
]
PADROES_2 = [
    [(0, 0, 1.5, 0.85), (1, 2, 1.6, 0.8)],
    [(0, 0, 0.55, 0.85), (0, 1 + SW, 0.3, 0.6), (1, 2, 1.6, 0.8)],
    [(0, 0, 1.5, 0.8), (1, 1 + SW, 2.0, 0.85)],
]

# ---------------- Introdução (capa): Rhodes sozinho em G9sus, a vassourinha crescendo, o baixo puxando ----------------
for k, m in enumerate([53, 57, 60, 64]):
    add(rhodes_b, rhodes(m, 2.2 * BEAT, 0.7), 0.02 + k * 0.03, pan=-0.35 + 0.7 * k / 3, gain=0.32, amt=0.3)
for k, m in enumerate([53, 57, 60, 64, 67]):
    add(rhodes_b, rhodes(m, 1.2 * BEAT, 0.55), (2 + SW) * BEAT + k * 0.012, pan=-0.35 + 0.7 * k / 4, gain=0.3, amt=0.3)
add(baixo_b, baixo(43, 2.8 * BEAT, 0.8), 0.0, gain=0.5)
add(baixo_b, baixo(39, 0.92 * BEAT, 0.85), 3 * BEAT, gain=0.5)
add(bat_b, giro_vassoura(2 * BEAT, 0.0, 1.0), 2 * BEAT, gain=0.05, amt=0.1)
add(bat_b, TAPS[0], (3 + 1 / 3) * BEAT, gain=0.08)
add(bat_b, TAPS[1], (3 + 2 / 3) * BEAT, gain=0.11)

# ---------------- O groove (compassos 1 a 25, durante o app) ----------------
nota_ant = 39
for c in range(1, 26):
    acordes = FORMA[c]
    prox = FORMA.get(c + 1, ['Cmaj9'])[0]
    secao_vel = 0.75 if c <= 8 else 0.68          # com melodia, o Rhodes acompanha mais baixo
    # Rhodes
    if len(acordes) == 1:
        for ini, dur, v in PADROES_1[rng.integers(len(PADROES_1))]:
            tocar_acorde(acordes[0], quando(c, ini), dur * BEAT, v * secao_vel / 0.75)
    else:
        for qual, ini, dur, v in PADROES_2[rng.integers(len(PADROES_2))]:
            tocar_acorde(acordes[qual], quando(c, ini), dur * BEAT, v * secao_vel / 0.75)
    # Contrabaixo andando: raiz, notas do acorde e aproximação cromática da próxima raiz
    r1 = perto(AC[acordes[0]][0], nota_ant)
    if len(acordes) == 1:
        _, terca, quinta, setima, _ = AC[acordes[0]]
        alvo = perto(AC[prox][0], r1)
        if alvo >= r1:
            linha = [r1, r1 + terca, r1 + quinta]
        else:
            linha = [r1, r1 - (12 - setima), r1 - 5]
    else:
        r2 = perto(AC[acordes[1]][0], r1)
        _, terca, quinta, setima, _ = AC[acordes[0]]
        linha = [r1, r1 + terca if r2 >= r1 else r1 - (12 - setima), r2]
        alvo = perto(AC[prox][0], r2)
    # meio tom acima ou abaixo da próxima raiz, quase sempre pelo lado da última nota (sem salto grande)
    lados = sorted((alvo - 1, alvo + 1), key=lambda x: abs(x - linha[-1]))
    linha.append(lados[0] if rng.random() < 0.8 else lados[1])
    for k, m in enumerate(linha):
        add(baixo_b, baixo(m, 0.93 * BEAT, 0.95 if k % 2 == 0 else 0.82), quando(c, k), gain=0.5)
    nota_ant = linha[-1]
    if '--notas' in sys.argv:
        nomes = 'C C# D Eb E F F# G Ab A Bb B'.split()
        print(c, '/'.join(acordes), ' '.join(nomes[m % 12] + str(m // 12 - 1) for m in linha))
    # Bateria: condução "tin, tin-ti tin, tin-ti", chimbal no 2 e no 4, vassourinha e bumbo leve
    for p in (0, 1, 1 + SW, 2, 3, 3 + SW):
        acento = 1.0 if p in (1, 3) else (0.62 if p % 1 else 0.82)
        add(bat_b, RIDES[rng.integers(3)], quando(c, p), pan=0.35, gain=0.13 * acento, amt=0.12)
    for p in (1, 3):
        add(bat_b, PE, quando(c, p), pan=-0.3, gain=0.09)
        add(bat_b, TAPS[rng.integers(3)], quando(c, p), pan=-0.1, gain=0.1)
    for p in range(4):
        add(bat_b, BUMBO, quando(c, p), gain=0.18 if p in (0, 2) else 0.13)
    for p in (SW, 1 + SW, 2 + SW):
        if rng.random() < 0.18:
            add(bat_b, TAPS[rng.integers(3)], quando(c, p), pan=-0.1, gain=0.05)
    add(bat_b, giro_vassoura(BAR), c * BAR, gain=0.035)
    if c in (8, 16, 24):            # virada de vassourinha em tercinas antes da próxima parte
        for k, p in enumerate((3, 3 + 1 / 3, 3 + 2 / 3)):
            add(bat_b, TAPS[k], quando(c, p), gain=0.09 + 0.03 * k, amt=0.1)
    if c in (9, 17):
        add(bat_b, RIDES[0], quando(c, 0), pan=0.35, gain=0.2, amt=0.2)
    # Vibrafone
    for ini, m, dur in MELODIA.get(c, []):
        add(vibes_b, vibrafone(m, dur * BEAT, rng.uniform(0.82, 0.95)), quando(c, swing(ini)), pan=0.15,
            gain=0.3, amt=0.3)

# ---------------- Final (capa): Cmaj9(#11) arpejado, contrabaixo grave e o prato soando ----------------
for k, m in enumerate([48, 52, 55, 59, 62, 66]):
    add(rhodes_b, rhodes(m, 3.2, 0.85), FINAL + k * 0.035, pan=-0.4 + 0.8 * k / 5, gain=0.32, amt=0.35)
add(vibes_b, vibrafone(86, 2.6, 0.85), FINAL + 0.25, pan=0.15, gain=0.3, amt=0.4)
add(baixo_b, baixo(36, 3.2, 1.0), FINAL, gain=0.55)
add(bat_b, RIDES[1], FINAL, pan=0.35, gain=0.24, amt=0.3)
add(bat_b, BUMBO, FINAL, gain=0.22)

# ---------------- Mixagem ----------------
t = tempo(TOTAL)
pan_lfo = 0.5 + 0.5 * np.sin(2 * np.pi * 2.6 * t)
rhodes_b[:, 0] *= 1 - 0.22 * pan_lfo           # trêmolo estéreo do Rhodes
rhodes_b[:, 1] *= 1 - 0.22 * (1 - pan_lfo)

tir = tempo(1.6)
ir = np.stack([rng.standard_normal(len(tir)) for _ in range(2)], axis=1) * np.exp(-tir / 0.35)[:, None]
ir = lp(ir, 4500)
ir[: int(0.015 * SR)] = 0
ir /= np.sqrt((ir ** 2).sum(axis=0))
rev = np.stack([fftconvolve(rev_send[:, k], ir[:, k])[:N] for k in range(2)], axis=1)

G = {'rhodes': 0.84, 'baixo': 1.19, 'vibes': 1.1, 'bateria': 2.25, 'reverb': 0.7}
mix = rhodes_b * G['rhodes'] + baixo_b * G['baixo'] + vibes_b * G['vibes'] + bat_b * G['bateria'] + rev * G['reverb']


def rms(b, a=4, z=66):
    return round(20 * np.log10(np.sqrt((b[int(a * SR):int(z * SR)] ** 2).mean()) + 1e-12), 1)


print('rms dB  rhodes', rms(rhodes_b), ' baixo', rms(baixo_b), ' vibes (24-66 s)', rms(vibes_b, 24),
      ' bateria', rms(bat_b), ' reverb', rms(rev * G['reverb']), ' mix', rms(mix))
mix = hp(mix, 30)
mix /= np.abs(mix).max()
mix = np.tanh(1.2 * mix) / np.tanh(1.2)
mix *= np.minimum(1, t / 0.02)[:, None]
fim = t > TOTAL - 1.6
mix[fim] *= np.linspace(1, 0, fim.sum())[:, None] ** 1.6
mix *= 0.89 / np.abs(mix).max()



def gravar(nome, x):
    with wave.open(nome, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())


saida = sys.argv[1] if len(sys.argv) > 1 else 'jazz.wav'
gravar(saida, mix)
if '--faixas' in sys.argv:          # cada instrumento separado, na escala da mixagem, para medir
    escala = 0.89 / np.abs(rhodes_b * G['rhodes'] + baixo_b * G['baixo'] + vibes_b * G['vibes'] + bat_b * G['bateria'] + rev * G['reverb']).max()
    for nome, b in (('rhodes', rhodes_b * G['rhodes']), ('baixo', baixo_b * G['baixo']), ('vibes', vibes_b * G['vibes']),
                    ('bateria', bat_b * G['bateria']), ('reverb', rev * G['reverb'])):
        gravar(f'faixa-{nome}.wav', b * escala)
print('ok', saida, f'{TOTAL:.1f}s')
