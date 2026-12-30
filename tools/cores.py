#cores
from pathlib import Path
from PIL import Image

SPRITES = Path(__file__).parent.parent / 'media' / 'sprites'

#clara, media, sombra e contorno
MARROM = ['#e8b775', '#b98752', '#9b7254', '#5b4435']

CORES = {
    'green': ['#aed16c', '#74a34d', '#527c46', '#2f4a35'],
    'blue': ['#93c6e2', '#5d94bf', '#47719b', '#2b3f5e'],
    'pink': ['#f4b8c2', '#d38397', '#aa617a', '#5e3348'],
    'red': ['#e5705f', '#b94a47', '#8f3841', '#4f2230'],
    'yellow': ['#f7df7a', '#d9b04a', '#ac8440', '#5f4730'],
    'purple': ['#c3a6e8', '#9273c4', '#6d5299', '#3b2b5c'],
    'orange': ['#f6a65a', '#d47836', '#a65a35', '#5c3229'],
    'white': ['#f4f1ea', '#cfcbd3', '#a19db0', '#565266'],
    'black': ['#5f5b70', '#444156', '#322f43', '#17151f'],
}


def rgb(cor):
    return tuple(int(cor[i:i + 2], 16) for i in (1, 3, 5))


def brilho(cor):
    return 0.3 * cor[0] + 0.59 * cor[1] + 0.11 * cor[2]


#pintar pelo brilho
def pintar(cor, paleta):
    clara, media, sombra, contorno = map(rgb, paleta)
    gema = tuple(round(c + (255 - c) * 0.55) for c in clara)
    tons = [contorno, sombra, media, clara, gema]
    pontos = [73, 121, 144, 190, 240]
    b = brilho(cor)
    if b < 30:
        return cor
    for i in range(4):
        if b <= pontos[i + 1] or i == 3:
            t = min(1, max(0, (b - pontos[i]) / (pontos[i + 1] - pontos[i])))
            return tuple(round(tons[i][k] + (tons[i + 1][k] - tons[i][k]) * t) for k in range(3))


for nome, paleta in CORES.items():
    pasta = SPRITES / 'cores' / nome
    pasta.mkdir(parents=True, exist_ok=True)
    troca = dict(zip(map(rgb, MARROM), map(rgb, paleta)))

    for arquivo in (SPRITES / 'sapo').glob('sapo_*.png'):
        img = Image.open(arquivo).convert('RGBA')
        px = img.load()
        for y in range(img.height):
            for x in range(img.width):
                r, g, b, a = px[x, y]
                px[x, y] = (*troca.get((r, g, b), (r, g, b)), a)
        img.save(pasta / arquivo.name)

    for arquivo in [*(SPRITES / 'ovo').glob('*.png'), *(SPRITES / 'girino').glob('*.png')]:
        img = Image.open(arquivo).convert('RGBA')
        px = img.load()
        for y in range(img.height):
            for x in range(img.width):
                r, g, b, a = px[x, y]
                if a:
                    px[x, y] = (*pintar((r, g, b), paleta), a)
        img.save(pasta / arquivo.name)
    print(nome, 'pronto')
