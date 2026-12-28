"""Makes the surface pictures in data/new/textures. Usage: make_textures.py [name ...]   (needs numpy, scipy, pillow)
Colours that only need a tint (paint, corduroy, linen) are grey here and coloured in data/new/materials.js."""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
from concurrent.futures import ProcessPoolExecutor
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'new', 'textures')
hexa = lambda s: np.array([int(s[i:i+2], 16) for i in (1, 3, 5)]) / 255.
def noise(h, w, seed, beta=2., fx=1., fy=1., lo=0., hi=1e9):
    """periodic 1/f noise, zero mean, unit deviation; fx, fy stretch it; lo, hi keep a band of frequencies"""
    r = np.random.default_rng(seed); y = np.fft.fftfreq(h)[:, None]*h*fy; x = np.fft.rfftfreq(w)[None]*w*fx
    f = np.hypot(x, y); f[0, 0] = 1; a = f**(-beta/2)*(f >= lo)*(f <= hi); a[0, 0] = 0
    n = np.fft.irfft2(np.fft.rfft2(r.standard_normal((h, w)))*a, (h, w)); return n/n.std()
def ramp(t, stops):
    t = np.clip(t, 0, 1); p = [s[0] for s in stops]; c = np.array([hexa(s[1]) for s in stops]); return np.stack([np.interp(t, p, c[:, i]) for i in range(3)], -1)
def save(name, img, q=86):
    a = np.clip(img*255+.5, 0, 255).astype('uint8'); Image.fromarray(a).save(f'{OUT}/{name}.webp', quality=q, method=6); print(name, a.shape, os.path.getsize(f'{OUT}/{name}.webp')//1024, 'KB', flush=True)
def normal(name, h, k, q=88):
    """height in pixels to a normal map"""
    dx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*.5*k; dy = (np.roll(h, -1, 0)-np.roll(h, 1, 0))*.5*k
    n = np.stack([-dx, dy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); save(name, n*.5+.5, q)
def bond(H, W, rows, cols, gap, r, shift=.5, wob=0., seed=0):
    """running bond: distance inside each brick (px), brick index, local coordinates"""
    y, x = np.mgrid[0:H, 0:W].astype('f4')
    if wob: x = x+noise(H, W, seed+1, 2.5, lo=6)*wob; y = y+noise(H, W, seed+2, 2.5, lo=6)*wob
    bh, bw = H/rows, W/cols; row = np.floor(y/bh); xs = x-(row % 2)*bw*shift; col = np.floor(xs/bw)
    u, v = xs-col*bw, y-row*bh; qx = np.abs(u-bw/2)-(bw/2-gap/2-r); qy = np.abs(v-bh/2)-(bh/2-gap/2-r)
    d = -(np.hypot(np.maximum(qx, 0), np.maximum(qy, 0))+np.minimum(np.maximum(qx, qy), 0)-r)
    return d, (row % rows).astype(int)*1000+(col % cols).astype(int), u/bw, v/bh
def per(idx, seed, n=1):
    r = np.random.default_rng(seed); t = r.random((60000, n)); return t[idx][..., 0] if n == 1 else t[idx]

def tile():  # 30 x 60 cm concrete-look porcelain, 2.4 x 2.4 m
    N = 2048; d, i, u, v = bond(N, N, 8, 4, 2.2, 1.0, 0.)
    big = [noise(N, N, s, 2.6, lo=2) for s in (1, 2, 3)]; k = i % 3; cloud = np.choose(k, big)
    # every tile shows its own piece of the pattern
    out = np.zeros((N, N)); fine = np.zeros((N, N)); f = noise(N, N, 9, 1.5, lo=40); tr = noise(N, N, 12, 1.8, fx=.35, fy=1.6, lo=12)
    r = np.random.default_rng(5); th, tw = N//8, N//4
    for a in range(8):
        for b in range(4):
            oy, ox = r.integers(0, N, 2); c = big[r.integers(3)]; fl = r.random() < .5
            g = lambda q: np.roll(q, (-oy, -ox), (0, 1))[:th, :tw][::(-1 if fl else 1)]
            out[a*th:(a+1)*th, b*tw:(b+1)*tw] = g(c)*.6+g(tr)*.4+r.normal()*.22; fine[a*th:(a+1)*th, b*tw:(b+1)*tw] = g(f)
    pores = np.clip(noise(N, N, 21, .6, lo=160)-2.6, 0, 1); pores = nd.gaussian_filter(pores, .6, mode='wrap')*2
    t = .5+out*.15+fine*.035-pores*.35
    c = ramp(t, [(0, '#77756f'), (.35, '#96948d'), (.6, '#a9a7a0'), (1, '#c1bfb8')]); m = np.clip(d+.3, 0, 1)[..., None]; c = c*m+hexa('#7f7c76')*(1-m)
    save('tile', c, 84); normal('tile_n', np.clip(d, 0, 2.2)*.7+fine*.05-pores*.7+out*.12, 1., 84)

def wood_at(x, y, seed, warp):  # x across the grain, y along it, in metres
    r = np.random.default_rng(seed); cx, dep, sl = r.uniform(-.12, .12), r.uniform(.03, .11), r.uniform(-.035, .035)
    X = x-cx+warp[0]*.012; D = dep+sl*y+warp[1]*.010; rad = np.sqrt(X*X+D*D)+.02*np.abs(X)
    return rad
def wood(H, W, ly, lx, seed, dark, rings=95., mirror=True, base=None):
    y, x = np.mgrid[0:H, 0:W]; y = y/H*ly; x = x/W*lx
    w0, w1 = noise(H, W, seed, 3.2, fx=1.4, fy=1., lo=1), noise(H, W, seed+1, 3.2, fx=1.4, lo=1)
    rad = wood_at(x-lx/2 if base is None else x-base, y, seed+2, (w0, w1)); p = rad*rings
    ph = p-np.floor(p); ring = np.where(ph < .82, ph/.82, (1-ph)/.18)**1.5; tone = noise(H, W, seed+3, 2.4, fx=1., fy=6., lo=1)
    fib = noise(H, W, seed+4, 1.1, fx=.5, fy=26., lo=20); pore = np.clip(noise(H, W, seed+5, .7, fx=.6, fy=18., lo=70)-1.25, 0, 2)
    fig = noise(H, W, seed+6, 2., fx=2.2, fy=.8, lo=5)
    return .56-ring*.24*dark+tone*.085+fib*.045-pore*.10+fig*.018, pore
WAL = [(0, '#24160e'), (.3, '#432c1d'), (.55, '#64442d'), (.8, '#805b3e'), (1, '#9a7450')]
CHE = [(0, '#5a2413'), (.3, '#81391f'), (.55, '#a1522f'), (.8, '#b86c42'), (1, '#cc8a5c')]
def veneer(name, st, seed, rings, dark):  # 0.9 m wide, 2.4 m long, grain runs down the picture
    H, W = 2048, 1024; out = np.zeros((H, W)); por = np.zeros((H, W)); edges = [0, 330, 690, 1024]
    for k in range(3):  # three leaves of veneer side by side
        a, b = edges[k], edges[k+1]; w = b-a; t, p = wood(H, w, 2.4, .9*w/W, seed+10*k, dark, rings); out[:, a:b] = t; por[:, a:b] = p
    save(name, ramp(out, st), 82); normal(name+'_n', -nd.gaussian_filter(por, .5)*1.2, .5, 80)
def walnut(): veneer('walnut', WAL, 31, 85., 1.)
def cherry(): veneer('cherry', CHE, 77, 70., .55)
def floor():  # walnut boards 18 cm wide, picture is 2.16 x 2.16 m
    N = 2048; W = N//12; out = np.zeros((N, N, 3)); h = np.zeros((N, N)); r = np.random.default_rng(3); W0 = 0
    for k in range(12):
        x0, x1 = round(k*N/12), round((k+1)*N/12); w = x1-x0; cut = r.integers(0, N); t, p = wood(N, w, 2.16, .18, 200+7*k, 1., 85., base=r.uniform(-.05, .23)); t2, p2 = wood(N, w, 2.16, .18, 900+7*k, 1., 85., base=r.uniform(-.05, .23))
        half = N//2+r.integers(-300, 300); m = (np.arange(N) < half)[:, None]; s, s2 = r.normal(0, .05, 2); q = np.where(m, t+s, t2+s2); pq = np.where(m, p, p2)
        yy = np.arange(N)[:, None]; xx = np.arange(w)[None]; d = np.minimum(np.minimum(xx+.5, w-xx-.5), np.minimum(np.abs(yy-half), np.minimum(yy+.5, N-yy-.5)))
        c = ramp(q, WAL)*np.clip(.35+d*.45, 0, 1)[..., None]; out[:, x0:x1] = np.roll(c, cut, 0); h[:, x0:x1] = np.roll(np.minimum(d, 2.)-pq*.5, cut, 0)
    save('floor', out, 82); normal('floor_n', h, .6, 80)
def brick():  # centre-cut veneer of old bricks: flat sawn faces, 2.08 x 1.2 m
    H, W = 1182, 2048; d, i, u, v = bond(H, W, 16, 8, 10., 3.5, .5, 1.6, 40)
    a = per(i, 1); b = per(i, 2); c = ramp(a, [(0, '#5b2f23'), (.22, '#7b4030'), (.45, '#94503a'), (.65, '#a5614a'), (.82, '#8a5a48'), (1, '#b27a60')])
    cl = noise(H, W, 41, 2.2, lo=10); gr = noise(H, W, 42, .7, lo=120); c = c*(1+.10*cl+.06*gr+(b-.5)*.18)[..., None]
    grit = np.clip(noise(H, W, 43, .9, lo=90)-1.9, 0, 1)[..., None]; c = c*(1-grit*.7)+hexa('#d8b79a')*grit*.6
    core = np.clip(1-np.hypot((u-.5)*2, (v-.5)*2.2), 0, 1)*np.clip(per(i, 3)-.62, 0, 1)*2.4; c = c*(1-core[..., None]*.55)+hexa('#3b2c29')*core[..., None]*.5  # dark fired hearts of some bricks
    lime = np.clip(noise(H, W, 44, 2., lo=14)-1.25, 0, 1)[..., None]*.35*(per(i, 4) > .5)[..., None]; c = c*(1-lime)+hexa('#cdbfae')*lime
    mort = hexa('#a79d90')*(1+.07*noise(H, W, 45, 1.2, lo=30))[..., None]; e = d+noise(H, W, 46, 1.4, lo=50)*1.1; m = np.clip(e*.6+.3, 0, 1)[..., None]
    saw = np.sin((u*260+per(i, 5)*9+cl*.6))*(per(i, 6) > .45)
    save('brick', c*m+mort*(1-m), 84); normal('brick_n', np.clip(e, -1, 5)*1.1+gr*.30+cl*.35+saw*.12-grit[..., 0]*1.2, .75, 84)
def cord():  # wide-wale corduroy, 12 x 12 cm, 24 ribs
    N = 768; y, x = np.mgrid[0:N, 0:N]; p = (x/N*24+noise(N, N, 50, 2.6, fx=1, fy=1, lo=2)*.05) % 1; rib = np.sqrt(np.clip(1-((p-.5)/.5)**2*.98, 0, 1)); fz = noise(N, N, 51, .9, fx=1.6, fy=.8, lo=60); pile = noise(N, N, 52, 2.2, fx=1.5, fy=.7, lo=3)
    g = .42+.50*rib+fz*.055+pile*.05; save('cord', np.repeat(np.clip(g, 0, 1)[..., None], 3, -1), 80); normal('cord_n', rib*15+fz*.7, .5, 84)
def linen():  # plain weave, 6 x 6 cm
    N = 512; y, x = np.mgrid[0:N, 0:N]; n = 64; jx = noise(N, N, 60, 1.6, fx=4, fy=.4, lo=2); jy = noise(N, N, 61, 1.6, fx=.4, fy=4, lo=2)
    a = np.abs(np.sin(np.pi*(x/N*n)+jx*.25)); b = np.abs(np.sin(np.pi*(y/N*n)+jy*.25)); ov = ((np.floor(x/N*n)+np.floor(y/N*n)) % 2)
    h = np.where(ov > 0, a*(.6+.4*b), b*(.6+.4*a)); t = np.where(ov > 0, jx, jy)
    save('linen', np.repeat(np.clip(.74+.2*h+t*.035, 0, 1)[..., None], 3, -1), 78); normal('linen_n', h*3+t*.3, .6, 80)
def green():  # glazed handmade tiles 7.5 x 15 cm, 1.2 x 1.2 m
    N = 1024; d, i, u, v = bond(N, N, 16, 8, 2.6, 2., .5, .5, 70); a = per(i, 71); cl = noise(N, N, 72, 2.6, lo=8)
    c = ramp(np.clip(a*.75+.12+cl*.10, 0, 1), [(0, '#0f1d18'), (.4, '#1b3329'), (.75, '#2a4a3b'), (1, '#40634f')]); edge = np.clip(1-d/9, 0, 1)[..., None]; c = c*(1+edge*.35)
    m = np.clip(d+.3, 0, 1)[..., None]; save('green', c*m+hexa('#3c423d')*(1-m), 82); tx, ty = per(i, 73)-.5, per(i, 74)-.5
    normal('green_n', np.clip(d, 0, 5)*.9+((u-.5)*tx*9+(v-.5)*ty*6)*m[..., 0]+cl*.9, .6, 84)
def cloud():  # soft grey mottling for micro-cement, quartz and painted plaster
    N = 512; c = noise(N, N, 80, 2.7, lo=2)*.07+noise(N, N, 81, 1.4, lo=30)*.018; save('cloud', np.repeat(np.clip(.82+c, 0, 1)[..., None], 3, -1), 80)
    normal('plaster_n', noise(N, N, 82, 1.7, lo=16)*.55+noise(N, N, 83, 2.6, lo=3)*.9, .22, 80)
def glaze():  # 16 single stove tiles with a red-brown glaze: dark where it ran thick, orange where it is thin
    M, n = 256, 4; y, x = np.mgrid[0:M, 0:M]/(M-1.); C = np.zeros((M*n, M*n, 3)); B = np.zeros((M*n, M*n)); r = np.random.default_rng(90)
    flow = noise(M*n, M*n, 91, 4.2, fx=.55, fy=1., lo=3); fine = noise(M*n, M*n, 92, 1.6, fx=.7, fy=1.3, lo=30); wave = noise(M*n, M*n, 93, 3.4, lo=8, hi=60)
    for k in range(n*n):
        o = (slice(k//n*M, (k//n+1)*M), slice(k % n*M, (k % n+1)*M)); w = r.random(5); side = np.minimum(x, 1-x); top = np.minimum(y, 1-y)
        t = .47+(w[0]-.5)*.2+flow[o]*.075+fine[o]*.009-.20*np.exp(-side/.13)*(.35+w[1])-.12*(x-.5)*(w[2]-.5)*2+.17*np.exp(-(1-y)/.12)*(.4+w[3])+.12*np.exp(-y/.09)*w[4]+.22*np.exp(-np.minimum(side*1.7, top)/.012)
        C[o] = ramp(t, [(0, '#1f0f0f'), (.3, '#391817'), (.5, '#54241a'), (.72, '#743a23'), (1, '#a56c40')]); B[o] = wave[o]
    save('glaze', C, 84); normal('glaze_n', B*1.5, .5, 84)
def outside():
    N = 1024; r = np.random.default_rng(7); d, i, u, v = bond(N, N, 16, 8, 5., 3., .5, .8, 100); g = noise(N, N, 101, 1., lo=50); c = ramp(.5+(per(i, 102)-.5)*.6+g*.1, [(0, '#5c5c5b'), (.5, '#7b7a78'), (1, '#9b9995')]); m = np.clip(d*.5+.2, 0, 1)[..., None]
    save('pavers', (c*m+hexa('#4b4a47')*(1-m))[::2, ::2], 78)
    M = 512; g1, g2 = noise(M, M, 110, 1.1, lo=30), noise(M, M, 111, 2.4, lo=2); save('grass', ramp(.5+g1*.17+g2*.10, [(0, '#2f3f1d'), (.5, '#5b7036'), (1, '#8d9c58')]), 76)
    out = np.zeros((M, M)); w = M/4; y, x = np.mgrid[0:M, 0:M]; k = np.floor(x/w).astype(int); f = noise(M, M, 112, 1.2, fx=.6, fy=14, lo=12); q = .55+f*.12+np.array([.05, -.07, .02, -.02])[k]; e = np.minimum(x % w, w-x % w)
    save('deck', ramp(q, [(0, '#5d3f29'), (.5, '#946a48'), (1, '#bf9671')])*np.clip(e/3-.1, .12, 1)[..., None], 78)
def view():  # what you see through the windows: sky, hills, trees, softly out of focus
    H, W = 768, 3072; y, x = np.mgrid[0:H, 0:W]; hor = H*.62; t = np.clip(y/hor, 0, 1)
    sky = ramp(t, [(0, '#5e94cf'), (.5, '#9fc4e4'), (.85, '#dbe8ee'), (1, '#f2efe6')]); cl = np.clip(noise(H, W, 120, 2.8, fx=1., fy=2.6, lo=3)*.6+noise(H, W, 121, 2., fx=1, fy=2., lo=14)*.25-.15, 0, 1)*np.clip(t*1.6, 0, 1); sky = sky*(1-cl[..., None]*.8)+cl[..., None]*.8*hexa('#fbfaf6')
    img = sky; one = lambda s, b, lo: noise(4, W, s, b, lo=lo)[0]
    for k, (c, lift, amp, s, lo) in enumerate([('#a9bdc6', 62, 26, 130, 2), ('#8aa39c', 34, 18, 131, 4), ('#66805f', 8, 10, 132, 6)]):
        top = hor-lift-one(s, 3., lo)*amp; m = np.clip((y-top[None])/2, 0, 1)[..., None]; img = img*(1-m)+hexa(c)*(1+.05*noise(H, W, 140+k, 2., lo=8))[..., None]*m
    for k, (c1, c2, base, amp, s) in enumerate([('#3d5630', '#7c9350', -8, 26, 150), ('#2c4124', '#61793b', 26, 34, 151)]):
        top = hor+base-np.clip(one(s, 1.7, 14)*.8+.2, -.6, 3)*amp-np.abs(one(s+9, 1.2, 80))*5; m = np.clip((y-top[None])/2, 0, 1)[..., None]; tx = noise(H, W, 160+k, 1.5, lo=60)*.16+noise(H, W, 170+k, 2., lo=20)*.13+.5-np.clip((y-top[None])/160, 0, .4); img = img*(1-m)+ramp(tx, [(0, c1), (1, c2)])*m
    g = np.clip((y-hor-58)/4, 0, 1)[..., None]; img = img*(1-g)+ramp(.55+noise(H, W, 180, 1.5, fy=3, lo=30)*.1, [(0, '#4d6330'), (1, '#93a35c')])*g
    save('view', nd.gaussian_filter(img, (1.6, 1.6, 0), mode=('nearest', 'wrap', 'nearest'))[:, ::2][::2] if False else nd.gaussian_filter(img, (1.3, 1.3, 0), mode=('nearest', 'wrap', 'nearest')), 78)
def art():
    H, W = 420, 760; y, x = np.mgrid[0:H, 0:W]; img = ramp(y/H*1.6, [(0, '#2b3a44'), (.5, '#8b8f7c'), (1, '#d9b98a')])
    for k, (c, b, a) in enumerate([('#4c5f63', .42, 34), ('#38504a', .55, 40), ('#26392f', .70, 30), ('#a9633a', .84, 16), ('#1c2822', .93, 10)]):
        top = H*b-noise(4, W, 200+k, 2.6, lo=1)[0]*a*.7; m = np.clip((y-top[None])/1.5, 0, 1)[..., None]; img = img*(1-m)+hexa(c)*m
    img = np.where((np.hypot(x-W*.72, y-H*.25) < 34)[..., None], hexa('#e8c48c'), img); save('art1', np.clip(img*(1+.05*noise(H, W, 210, 1., lo=30))[..., None], 0, 1), 80)
    for n, (bg, sh) in enumerate([('#e3d7c3', [('#7d3f25', .36, .42, .24), ('#4e5a37', .62, .60, .20), ('#26241f', .52, .25, .07)]), ('#6e3b22', [('#d8b27c', .5, .40, .22), ('#2f3a2c', .5, .78, .26)])]):
        H2 = W2 = 360; y2, x2 = np.mgrid[0:H2, 0:W2]/360.; im = np.ones((H2, W2, 3))*hexa(bg)
        for c, a, b, q in sh: im = np.where((np.hypot((x2-a), (y2-b)*1.1)+noise(H2, W2, 220, 3., lo=1)*.012 < q)[..., None], hexa(c), im)
        save(f'art{n+2}', np.clip(im*(1+.05*noise(H2, W2, 230+n, 1., lo=20))[..., None], 0, 1), 80)
ALL = dict(tile=tile, walnut=walnut, cherry=cherry, floor=floor, brick=brick, cord=cord, linen=linen, green=green, cloud=cloud, glaze=glaze, outside=outside, view=view, art=art)
def run(n): ALL[n]()
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(6) as ex: list(ex.map(run, sys.argv[1:] or ALL))
