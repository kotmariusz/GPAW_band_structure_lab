"""Animations for the band structure lab, made with Manim Community.

Render one scene with, for example:
    manim -qh scenes.py BrillouinZone

Bands and gaps come from the JSON files of the app, so the films and the app
always show the same numbers.
"""
import json
import textwrap
from pathlib import Path

import numpy as np
from manim import *

HERE = Path(__file__).parent
DATA = next(p for p in [HERE.parent / 'data', HERE.parent / 'app' / 'data'] if p.exists())

STAGE, INK, SOFT = '#004651', '#F1FBFA', '#A9D3D4'
YELLOW_, HOT = '#FFCF45', '#FF7D5C'
FACE = '#1F5F69'

config.background_color = STAGE
Text.set_default(font='IBM Plex Sans', color=INK)
MathTex.set_default(color=INK)


def load(name):
    return json.loads((DATA / f'{name}.json').read_text())


def say(scene, text, old=None, wait=1.2):
    """Put a sentence at the bottom, replacing the previous one. Long ones take two lines."""
    n = len(text)
    lines = [text] if n <= 58 else textwrap.wrap(text, max(n // 2 + 7, 40))
    new = VGroup(*[Text(x, font_size=33) for x in lines]).arrange(DOWN, buff=0.13).move_to(DOWN * 3.3)
    if old is None:
        scene.play(FadeIn(new), run_time=0.5)
    else:
        scene.play(FadeOut(old, run_time=0.3), FadeIn(new, run_time=0.5))
    if wait:
        scene.wait(wait)
    return new


def hexagon_points(radius, start=0):
    return [radius * np.array([np.cos(a), np.sin(a), 0]) for a in start + np.arange(6) * PI / 3]


def contour_lines(table, xs, ys, level, place, color, width, opacity):
    """Lines of equal height through a table (marching squares), joined to one object"""
    out = VMobject(stroke_color=color, stroke_width=width, stroke_opacity=opacity)
    t = table - level
    for j in range(len(ys) - 1):
        for i in range(len(xs) - 1):
            c = (t[j, i], t[j, i + 1], t[j + 1, i + 1], t[j + 1, i])
            if min(c) >= 0 or max(c) < 0:
                continue
            corner = [(xs[i], ys[j]), (xs[i + 1], ys[j]), (xs[i + 1], ys[j + 1]), (xs[i], ys[j + 1])]
            cut = []
            for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
                if (c[a] >= 0) != (c[b] >= 0):
                    s = c[a] / (c[a] - c[b])
                    cut.append(place(corner[a][0] + s * (corner[b][0] - corner[a][0]), corner[a][1] + s * (corner[b][1] - corner[a][1])))
            for p, q in zip(cut[::2], cut[1::2]):
                out.start_new_path(p)
                out.add_line_to(q)
    return out


class BrillouinZone(Scene):
    """Honeycomb -> lattice -> reciprocal lattice -> perpendicular bisectors -> first zone."""

    def construct(self):
        a = 1.25
        a1, a2 = a * np.array([1, 0, 0]), a * np.array([-1 / 2, np.sqrt(3) / 2, 0])
        shift = (2 * a1 + a2) / 3
        lattice, basis, bonds = VGroup(), VGroup(), VGroup()
        for i in range(-6, 7):
            for j in range(-6, 7):
                p = i * a1 + j * a2
                if abs(p[0]) > 4.6 or abs(p[1]) > 2.4:
                    continue
                lattice.add(Dot(p, radius=0.11, color=INK))
                basis.add(Dot(p + shift, radius=0.11, color=SOFT))
                for d in (shift, shift - a1, shift - a1 - a2):
                    bonds.add(Line(p, p + d, color=SOFT, stroke_width=3, stroke_opacity=0.6))
        up = UP * 0.45
        for g in (lattice, basis, bonds):
            g.shift(up)
        self.play(FadeIn(bonds), FadeIn(lattice), FadeIn(basis), run_time=1)
        t = say(self, 'Graphene: two atoms in every cell')
        A1 = Arrow(up, a1 + up, buff=0, color=YELLOW_, stroke_width=7, max_tip_length_to_length_ratio=0.22)
        A2 = Arrow(up, a2 + up, buff=0, color=YELLOW_, stroke_width=7, max_tip_length_to_length_ratio=0.22)
        l1 = MathTex(r'\mathbf{a}_1', color=YELLOW_).next_to(A1, DOWN, buff=0.1)
        l2 = MathTex(r'\mathbf{a}_2', color=YELLOW_).next_to(A2, LEFT, buff=0.05)
        self.play(GrowArrow(A1), GrowArrow(A2), FadeIn(l1, l2))
        t = say(self, 'For the zone only the lattice matters: one point per cell', t, 0.6)
        self.play(FadeOut(basis), FadeOut(bonds), run_time=0.8)
        self.wait(0.5)

        rule = MathTex(r'\mathbf{a}_i\cdot\mathbf{b}_j = 2\pi\,\delta_{ij}', font_size=46).to_corner(UR, buff=0.45)
        t = say(self, 'The reciprocal vectors stand at right angles to the crystal vectors', t, 0.2)
        b = 1.75                                          # length of b1 on screen
        b1 = b * np.array([np.sqrt(3) / 2, 1 / 2, 0])     # normal to a2
        b2 = b * np.array([0, 1, 0])                      # normal to a1
        B1 = Arrow(up, b1 + up, buff=0, color=HOT, stroke_width=7, max_tip_length_to_length_ratio=0.16)
        B2 = Arrow(up, b2 + up, buff=0, color=HOT, stroke_width=7, max_tip_length_to_length_ratio=0.16)
        m1 = MathTex(r'\mathbf{b}_1', color=HOT).next_to(B1.get_end(), RIGHT, buff=0.1)
        m2 = MathTex(r'\mathbf{b}_2', color=HOT).next_to(B2.get_end(), RIGHT, buff=0.1)
        self.play(Write(rule), GrowArrow(B1), GrowArrow(B2), FadeIn(m1, m2), lattice.animate.set_opacity(0.35), run_time=1.6)
        self.wait(1.2)

        rec = VGroup()
        for i in range(-5, 6):
            for j in range(-5, 6):
                p = i * b1 + j * b2 + up
                if abs(p[0]) < 4 and -2.45 < p[1] < 3.6:       # keeps the formula free
                    rec.add(Dot(p, radius=0.08, color=HOT))
        self.play(FadeOut(lattice, A1, A2, l1, l2), FadeIn(rec), run_time=1)
        t = say(self, 'This is the reciprocal lattice, the space where k lives', t)

        G = [b1, b2, b2 - b1, -b1, -b2, b1 - b2]
        self.play(FadeOut(B1, B2, m1, m2), run_time=0.4)
        t = say(self, 'Go halfway to each neighbour and draw a line across', t, 0.1)
        half, cut = VGroup(), VGroup()
        for n, g in enumerate(G):
            u = np.array([-g[1], g[0], 0]) / np.linalg.norm(g)
            d = DashedLine(up, g + up, color=SOFT, stroke_width=3)
            c = Line(g / 2 - 2.2 * u + up, g / 2 + 2.2 * u + up, color=INK, stroke_width=3)
            half.add(d)
            cut.add(c)
            self.play(Create(d), run_time=0.45 if n < 2 else 0.18)
            self.play(Create(c), run_time=0.6 if n < 2 else 0.22)
        corner = b / np.sqrt(3)
        zone = Polygon(*[p + up for p in hexagon_points(corner, 0)], color=YELLOW_, stroke_width=6, fill_color=YELLOW_, fill_opacity=0.18)
        self.play(FadeIn(zone), FadeOut(half), cut.animate.set_stroke(opacity=0.25), run_time=1)
        t = say(self, 'Everything closer to the centre than to any other point: the first Brillouin zone', t, 1.6)

        self.play(FadeOut(rec, cut, rule), run_time=0.5)
        s = 1.9
        big = zone.copy().scale(s, about_point=up).set_stroke(INK, 5).set_fill(FACE, 1)
        self.play(Transform(zone, big), run_time=0.8)
        K = corner * s * np.array([1, 0, 0]) + up
        M = b1 / 2 * s + up
        wedge = Polygon(up, M, K, color=YELLOW_, stroke_width=6, fill_color=YELLOW_, fill_opacity=0.25)
        dots = VGroup(*[Dot(p, radius=0.1, color=YELLOW_) for p in (up, M, K)])
        names = VGroup(MathTex(r'\Gamma', color=YELLOW_, font_size=54).next_to(dots[0], DL, buff=0.08),
                       MathTex('M', color=YELLOW_, font_size=54).next_to(dots[1], UR, buff=0.08),
                       MathTex('K', color=YELLOW_, font_size=54).next_to(dots[2], RIGHT, buff=0.12))
        self.play(LaggedStart(*[FadeIn(VGroup(d, n)) for d, n in zip(dots, names)], lag_ratio=0.4))
        t = say(self, 'The centre is Γ. Corners are K, the middles of edges are M', t)
        self.play(Create(wedge))
        copies = VGroup(*[wedge.copy().set_stroke(SOFT, 2).set_fill(SOFT, 0.10).rotate(k * PI / 3, about_point=up) for k in range(6)])
        flip = wedge.copy().set_stroke(SOFT, 2).set_fill(SOFT, 0.10).rotate(PI, axis=RIGHT, about_point=up)
        copies.add(*[flip.copy().rotate(k * PI / 3, about_point=up) for k in range(6)])
        self.play(LaggedStart(*[FadeIn(c) for c in copies], lag_ratio=0.08), run_time=1.4)
        say(self, 'Twelve copies of one small triangle fill the zone, so that triangle is enough', t, 2.4)


class BandFolding(Scene):
    """The free-electron parabola, folded into the first zone; then a weak potential opens gaps."""

    def construct(self):
        ax = Axes(x_range=[-3, 3, 1], y_range=[0, 9.6, 3], x_length=11, y_length=5.2, tips=False,
                  axis_config=dict(color=SOFT, stroke_width=2, include_ticks=False)).shift(UP * 0.75)
        ey = MathTex('E').next_to(ax.y_axis.get_end(), LEFT, buff=0.15)
        kx = MathTex('k').next_to(ax.x_axis.get_end(), DOWN, buff=0.15)
        ticks = VGroup(*[MathTex(s, font_size=32).next_to(ax.c2p(x, 0), DOWN, buff=0.15) for x, s in
                         [(-2, r'-\tfrac{2\pi}{a}'), (-1, r'-\tfrac{\pi}{a}'), (1, r'\tfrac{\pi}{a}'), (2, r'\tfrac{2\pi}{a}')]])
        self.play(Create(ax), FadeIn(ey, kx, ticks), run_time=1)
        # pieces of the parabola, one for each stretch of length 1 in k (zone from -1 to 1)
        def piece(lo, hi, color, dx=0):
            return ax.plot(lambda k: (k - dx) ** 2, x_range=[lo + dx, hi + dx, 0.02], color=color, stroke_width=6)
        first = piece(-1, 1, INK)
        outer = [piece(1, 2, YELLOW_), piece(-2, -1, YELLOW_), piece(2, 3, HOT), piece(-3, -2, HOT)]
        self.play(Create(first), run_time=0.8)
        self.play(*[Create(p) for p in outer[:2]], run_time=0.6)
        self.play(*[Create(p) for p in outer[2:]], run_time=0.6)
        t = say(self, 'A free electron: energy grows with the square of k', None)
        zone = Rectangle(width=ax.c2p(1, 0)[0] - ax.c2p(-1, 0)[0], height=5.2, stroke_width=0, fill_color=INK, fill_opacity=0.10).move_to(ax.c2p(0, 4.8))
        walls = VGroup(*[DashedLine(ax.c2p(x, 0), ax.c2p(x, 9.6), color=SOFT, stroke_width=2) for x in (-1, 1)])
        self.play(FadeIn(zone), Create(walls))
        t = say(self, 'In a crystal, k and k + G are the same wave. Only the first zone is needed', t, 1.4)
        t = say(self, 'So move the outer pieces back by G', t, 0.1)
        self.play(Transform(outer[0], piece(1, 2, YELLOW_, -2)), Transform(outer[1], piece(-2, -1, YELLOW_, 2)), run_time=1.6)
        self.play(Transform(outer[2], piece(2, 3, HOT, -2)), Transform(outer[3], piece(-3, -2, HOT, 2)), run_time=1.6)
        t = say(self, 'The folded parabola: several energies at every k. These are the bands', t, 1.6)

        # now the central equation with a weak periodic potential
        ks = np.linspace(-1, 1, 161)

        def bands(v):
            g = np.arange(-4, 5) * 2
            E = []
            for k in ks:
                h = np.diag((k + g) ** 2.0) + v * (np.eye(9, k=1) + np.eye(9, k=-1)) + 0.7 * v * (np.eye(9, k=2) + np.eye(9, k=-2))
                E.append(np.linalg.eigvalsh(h)[:3])
            return np.array(E)

        V = ValueTracker(0)
        cols = [INK, YELLOW_, HOT]

        def draw():
            e = bands(V.get_value())
            return VGroup(*[VMobject(color=cols[n], stroke_width=6).set_points_as_corners([ax.c2p(k, x) for k, x in zip(ks, e[:, n])]) for n in range(3)])
        live = always_redraw(draw)
        self.remove(first, *outer)
        self.add(live)
        t = say(self, 'Now switch on the potential of the atoms', t, 0.1)
        self.play(V.animate.set_value(0.55), run_time=3)
        e = bands(0.55)
        gaps = VGroup()
        for n in (0, 1):
            lo, hi = e[:, n].max(), e[:, n + 1].min()
            r = Rectangle(width=ax.c2p(1, 0)[0] - ax.c2p(-1, 0)[0], height=ax.c2p(0, hi)[1] - ax.c2p(0, lo)[1], stroke_width=0, fill_color=INK, fill_opacity=0.28).move_to(ax.c2p(0, (lo + hi) / 2))
            gaps.add(VGroup(r, Text('gap', font_size=26).next_to(r, RIGHT, buff=0.2)))
        self.play(FadeIn(gaps))
        say(self, 'Where two pieces met, they push each other apart: a gap', t, 2.6)


class WalkThePath(Scene):
    """A k-point walks along Gamma-M-K-Gamma and draws the PBE bands of graphene."""

    def construct(self):
        d = load('bands_graphene')
        s = d['sets']['PBE']
        eps, nv = np.array(s['eps']), s['nv']
        start, seg = 0, {}
        for x in d['segs']:
            seg[x['a'] + x['b']] = (start, x['n'], x['length'])
            start += x['n']
        xs, idx, ticks, x0 = [], [], [0], 0
        for a, b in ('GM', 'MK', 'KG'):
            if a + b in seg:
                i, n, L = seg[a + b]
                order = np.arange(i, i + n)
            else:
                i, n, L = seg[b + a]
                order = np.arange(i, i + n)[::-1]
            xs += list(x0 + np.linspace(0, L, n))
            idx += list(order)
            x0 += L
            ticks.append(x0)
        xs, E = np.array(xs), eps[idx]

        c = LEFT * 4.3 + UP * 0.75
        R = 2.0
        hexa = Polygon(*[p + c for p in hexagon_points(R)], color=INK, stroke_width=4, fill_color=FACE, fill_opacity=1)
        K = c + R * np.array([1, 0, 0])
        M = c + R * np.sqrt(3) / 2 * np.array([np.cos(PI / 6), np.sin(PI / 6), 0])
        P = [c, M, K, c]
        dots = VGroup(*[Dot(p, radius=0.09, color=INK) for p in P[:3]])
        names = VGroup(MathTex(r'\Gamma').next_to(c, DL, buff=0.1), MathTex('M').next_to(M, UR, buff=0.08), MathTex('K').next_to(K, RIGHT, buff=0.12))
        self.play(FadeIn(hexa), FadeIn(dots), FadeIn(names))
        lo, hi = -20, 10
        ax = Axes(x_range=[0, x0, x0], y_range=[lo, hi, 5], x_length=6.6, y_length=5.3, tips=False,
                  axis_config=dict(color=SOFT, stroke_width=2, include_ticks=False)).move_to(RIGHT * 2.75 + UP * 0.75)
        lines = VGroup(*[Line(ax.c2p(t, lo), ax.c2p(t, hi), color=SOFT, stroke_width=1.5) for t in ticks])
        labels = VGroup(*[MathTex(n, font_size=40).next_to(ax.c2p(t, lo), DOWN, buff=0.15) for n, t in zip([r'\Gamma', 'M', 'K', r'\Gamma'], ticks)])
        zero = DashedLine(ax.c2p(0, 0), ax.c2p(x0, 0), color=SOFT, stroke_width=2.5)
        fermi = Text('Fermi level', font_size=20, color=SOFT).next_to(ax.c2p(x0, 0), UP, buff=0.08).align_to(ax.c2p(x0, 0), RIGHT)
        nums = VGroup(*[Text(str(e).replace('-', '−'), font_size=20, color=SOFT).next_to(ax.c2p(0, e), LEFT, buff=0.12) for e in (-20, -10, 0, 10)])
        ey = Text('Energy (eV)', font_size=20, color=SOFT).rotate(PI / 2).next_to(ax, LEFT, buff=0.55)
        self.play(FadeIn(lines, labels, zero, fermi, nums, ey))
        t = say(self, 'At every k-point there is a list of energies', None, 0.6)

        T = ValueTracker(0)

        def where():
            x = T.get_value()
            n = min(2, int(np.searchsorted(ticks, x, side='right') - 1))
            return interpolate(P[n], P[n + 1], (x - ticks[n]) / (ticks[n + 1] - ticks[n]))

        def en(n, x):
            return float(np.interp(x, xs, E[:, n]))

        trail = always_redraw(lambda: VMobject(color=YELLOW_, stroke_width=7).set_points_as_corners(
            [P[n] for n in range(4) if ticks[n] <= T.get_value()] + [where()]))
        kdot = always_redraw(lambda: Dot(where(), radius=0.13, color=HOT))

        def curves():
            x = T.get_value()
            g = VGroup()
            m = xs <= x
            for n in range(E.shape[1]):
                pts = [ax.c2p(a, b) for a, b in zip(xs[m], E[m, n])] + [ax.c2p(x, en(n, x))]
                keep, run = [], []
                for p, e in zip(pts, list(E[m, n]) + [en(n, x)]):
                    if e <= hi:
                        run.append(p)
                    elif run:
                        keep.append(run)
                        run = []
                if run:
                    keep.append(run)
                for r in keep:
                    if len(r) > 1:
                        g.add(VMobject(color=INK if n < nv else YELLOW_, stroke_width=4.5).set_points_as_corners(r))
            return g

        now = always_redraw(lambda: VGroup(
            Line(ax.c2p(T.get_value(), lo), ax.c2p(T.get_value(), hi), color=HOT, stroke_width=2),
            *[Dot(ax.c2p(T.get_value(), en(n, T.get_value())), radius=0.07, color=HOT) for n in range(E.shape[1]) if en(n, T.get_value()) <= hi]))
        self.add(trail, always_redraw(curves), now, kdot)
        self.bring_to_front(dots, names)
        t = say(self, 'Walk along the path and write them down', t, 0)
        self.play(T.animate.set_value(ticks[1]), run_time=3.2, rate_func=linear)
        self.play(T.animate.set_value(ticks[2]), run_time=2, rate_func=linear)
        ring = Circle(radius=0.3, color=HOT, stroke_width=5).move_to(ax.c2p(ticks[2], 0))
        self.play(Create(ring))
        t = say(self, 'At K a filled and an empty band touch: the Dirac point', t, 1.8)
        self.play(T.animate.set_value(ticks[3]), run_time=3.4, rate_func=linear)
        say(self, 'White bands are filled, yellow bands are empty. Miss K, and you see a false gap', t, 2.6)


class SelfConsistency(Scene):
    """Density -> potential -> wave functions -> density, with the log of a silicon run."""

    def construct(self):
        log = json.loads((HERE / 'data' / 'scf_silicon.json').read_text())
        c = LEFT * 3.05 + UP * 0.75
        spots = [c + UP * 2.0, c + RIGHT * 2.35 + DOWN * 1.35, c + LEFT * 2.35 + DOWN * 1.35]
        tex = [r'n(\mathbf{r})', r'v[n](\mathbf{r})', r'\psi_{n\mathbf{k}}(\mathbf{r})']
        word = ['density', 'potential', 'wave functions']
        nodes = VGroup()
        for p, m, w in zip(spots, tex, word):
            box = RoundedRectangle(width=2.5, height=1.25, corner_radius=0.15, color=INK, stroke_width=3, fill_color=FACE, fill_opacity=1)
            nodes.add(VGroup(box, VGroup(MathTex(m, font_size=42), Text(w, font_size=20, color=SOFT)).arrange(DOWN, buff=0.12)).move_to(p))

        def link(a, b, ang):
            return CurvedArrow(a, b, angle=ang, color=SOFT, stroke_width=5, tip_length=0.22)
        links = [link(nodes[0].get_right() + DOWN * .1, nodes[1].get_top() + RIGHT * .2, -1.0),
                 link(nodes[1].get_bottom() + LEFT * .3, nodes[2].get_bottom() + RIGHT * .3, -0.55),
                 link(nodes[2].get_top() + LEFT * .2, nodes[0].get_left() + DOWN * .1, -1.0)]
        self.play(FadeIn(nodes[0]))
        t = say(self, 'Start with a guess for the electron density', None, 0.8)
        self.play(Create(links[0]), FadeIn(nodes[1]))
        t = say(self, 'The density decides the potential that the electrons feel', t, 0.9)
        self.play(Create(links[1]), FadeIn(nodes[2]))
        eq = MathTex(r'\left(-\tfrac12\nabla^2 + v\right)\psi_{n\mathbf{k}} = \varepsilon_{n\mathbf{k}}\,\psi_{n\mathbf{k}}', font_size=38, color=YELLOW_).move_to(c + DOWN * 0.35)
        self.play(Write(eq))
        t = say(self, 'Solve for the wave functions in this potential, at every k-point of the mesh', t, 1.2)
        self.play(Create(links[2]))
        t = say(self, 'Fill the lowest states and add them up: a new density', t, 1)

        ys = [r[2] for r in log if r[2] is not None]
        ns = [r[0] for r in log if r[2] is not None]
        ax = Axes(x_range=[1, ns[-1] + 0.5, 1], y_range=[-7, 0, 1], x_length=4.9, y_length=4.4, tips=False,
                  axis_config=dict(color=SOFT, stroke_width=2, include_ticks=False)).move_to(RIGHT * 4.05 + UP * 0.8)
        lab = VGroup(Text('Change of the density', font_size=22).next_to(ax, UP, buff=0.15),
                     Text('step', font_size=20, color=SOFT).next_to(ax, DOWN, buff=0.1).align_to(ax, RIGHT),
                     *[MathTex(f'10^{{{y}}}', font_size=28, color=SOFT).next_to(ax.c2p(1, y), LEFT, buff=0.12) for y in (0, -2, -4, -6)])
        goal = DashedLine(ax.c2p(1, -6), ax.c2p(ns[-1] + 0.5, -6), color=YELLOW_, stroke_width=3)
        gl = Text('converged', font_size=20, color=YELLOW_).next_to(goal, DOWN, buff=0.08).align_to(goal, LEFT)
        self.play(FadeIn(ax, lab, goal, gl))
        t = say(self, 'Is it the same as the old one? If not, go round again', t, 0.2)
        ball = Dot(links[0].point_from_proportion(0), radius=0.15, color=HOT)
        self.add(ball)
        pts = [ax.c2p(n, y) for n, y in zip(ns, ys)]
        prev = None
        for i, p in enumerate(pts):
            rt = 0.45 if i < 2 else 0.17
            for l in links:
                self.play(MoveAlongPath(ball, l), run_time=rt, rate_func=linear)
            d = Dot(p, radius=0.09, color=HOT)
            self.play(FadeIn(d, scale=2), *([Create(Line(prev, p, color=HOT, stroke_width=4))] if prev is not None else []), run_time=0.2)
            prev = p
        self.play(nodes[0][0].animate.set_stroke(YELLOW_, 6), FadeOut(ball))
        t = say(self, f'After {log[-1][0]} steps nothing changes any more: the density is self-consistent', t, 1.8)
        say(self, 'Values from a GPAW run for silicon. The cutoff and k-mesh still need their own test', t, 2.4)


class Functionals(Scene):
    """What LDA, PBE and HSE06 look at, and the gap of silicon that each one gives."""

    def construct(self):
        si = load('bands_si')['sets']
        gaps = {k: si[k]['gap'] for k in ('LDA', 'PBE', 'HSE06')}
        exp, cols = 1.17, {'LDA': '#D9A520', 'PBE': '#4CC3D6', 'HSE06': HOT}

        def dens(x):
            return 0.35 + 1.0 * np.exp(-((x + 0.75) / 0.42) ** 2) + 0.75 * np.exp(-((x - 0.8) / 0.5) ** 2)
        xs = {'LDA': -4.6, 'PBE': 0, 'HSE06': 4.6}
        what = {'LDA': 'the density here', 'PBE': 'the density and its slope', 'HSE06': 'also the other electrons'}
        base = {}
        t = None
        for k in xs:
            ax = Axes(x_range=[-2, 2], y_range=[0, 1.7], x_length=3.7, y_length=1.9, tips=False,
                      axis_config=dict(color=SOFT, stroke_width=2, include_ticks=False)).move_to([xs[k], 1.75, 0])
            g = ax.plot(dens, x_range=[-2, 2, 0.02], color=INK, stroke_width=5)
            base[k] = (ax, g, Text(k, font_size=38, weight=BOLD, color=cols[k]).next_to(ax, UP, buff=0.2))
        self.play(*[FadeIn(a, n) for a, g, n in base.values()], *[Create(g) for a, g, n in base.values()], run_time=1.2)
        t = say(self, 'The same density, three ways to read it', t, 1)

        def mark(k, x):
            ax = base[k][0]
            return Dot(ax.c2p(x, dens(x)), radius=0.11, color=cols[k])
        subs = {k: Text(what[k], font_size=24, color=SOFT).next_to(base[k][0], DOWN, buff=0.18) for k in xs}
        p = -0.35
        d1 = mark('LDA', p)
        self.play(FadeIn(d1, scale=2), FadeIn(subs['LDA']))
        t = say(self, 'LDA looks at one point at a time and asks only how high the density is', t, 1.2)
        d2, ax = mark('PBE', p), base['PBE'][0]
        h = 1e-3
        sl = (dens(p + h) - dens(p - h)) / (2 * h)
        tan = Line(ax.c2p(p - 0.4, dens(p) - 0.4 * sl), ax.c2p(p + 0.4, dens(p) + 0.4 * sl), color=cols['PBE'], stroke_width=6)
        self.play(FadeIn(d2, scale=2), Create(tan), FadeIn(subs['PBE']))
        t = say(self, 'PBE also asks how steep the density is at that point', t, 1.2)
        d3, ax = mark('HSE06', p), base['HSE06'][0]
        arcs = VGroup(*[ArcBetweenPoints(d3.get_center(), ax.c2p(q, dens(q)), angle=-1.1 if q > p else 1.1, color=cols['HSE06'], stroke_width=3.5) for q in (-1.5, -0.95, 0.3, 0.85, 1.5)])
        self.play(FadeIn(d3, scale=2), LaggedStart(*[Create(a) for a in arcs], lag_ratio=0.2), FadeIn(subs['HSE06']))
        t = say(self, 'HSE06 also uses the wave functions, so every point feels its surroundings', t, 1.4)

        y0, sc = -2.4, 1.5
        bars, nums = VGroup(), VGroup()
        for k in xs:
            r = Rectangle(width=1.0, height=gaps[k] * sc, stroke_width=0, fill_color=cols[k], fill_opacity=1).move_to([xs[k], y0 + gaps[k] * sc / 2, 0])
            bars.add(r)
            nums.add(Text(f'{gaps[k]:.2f} eV', font_size=26).next_to(r, RIGHT, buff=0.2))
        ln = DashedLine([-6.4, y0 + exp * sc, 0], [6.4, y0 + exp * sc, 0], color=YELLOW_, stroke_width=3)
        ll = Text('measured 1.17 eV', font_size=22, color=YELLOW_).next_to(ln, UP, buff=0.08).align_to(ln, LEFT)
        t = say(self, 'The band gap of silicon', t, 0.1)
        self.play(Create(ln), FadeIn(ll))
        self.play(*[GrowFromEdge(b, DOWN) for b in bars], run_time=1.2)
        self.play(FadeIn(nums))
        self.wait(1.2)
        say(self, 'LDA and PBE give less than half of it. HSE06 comes close, and costs far more time', t, 2.8)


class MeshAndK(Scene):
    """k-meshes on the zone of graphene; does one of the points hit K, and where is the Fermi level?"""

    def construct(self):
        rows = {r['n']: r for r in load('convergence')['graphene']}
        c, R = LEFT * 3.6 + UP * 0.75, 2.35
        hexa = Polygon(*[p + c for p in hexagon_points(R)], color=INK, stroke_width=4, fill_color=FACE, fill_opacity=1)
        s = R * np.sqrt(3)                                 # length of b1 on screen: twice Gamma-M
        b1, b2 = s * np.array([np.sqrt(3) / 2, -1 / 2, 0]), s * np.array([np.sqrt(3) / 2, 1 / 2, 0])
        # K = (b1 + b2) / 3 points along +x
        K = c + (b1 + b2) / 3

        def mesh(n):
            g = VGroup()
            G = [i * b1 + j * b2 for i in (-1, 0, 1) for j in (-1, 0, 1)]
            for i in range(n):
                for j in range(n):
                    p = i / n * b1 + j / n * b2
                    p = p - b1 * round(i / n) - b2 * round(j / n)
                    d = [np.linalg.norm(p - g0) for g0 in G]
                    for g0, x in zip(G, d):
                        if x < min(d) + 1e-6:
                            g.add(Dot(p - g0 + c, radius=0.055, color=INK))
            return g

        ax = Axes(x_range=[-0.35, 0.35, 0.35], y_range=[-2.5, 2.5, 1], x_length=4.8, y_length=4.7, tips=False,
                  axis_config=dict(color=SOFT, stroke_width=2, include_ticks=False)).move_to(RIGHT * 3.55 + UP * 0.75)
        frame = VGroup(Line(ax.c2p(-0.35, -2.5), ax.c2p(-0.35, 2.5), color=SOFT, stroke_width=2),
                       Line(ax.c2p(0, -2.5), ax.c2p(0, 2.5), color=SOFT, stroke_width=1.5),
                       DashedLine(ax.c2p(-0.35, 0), ax.c2p(0.35, 0), color=YELLOW_, stroke_width=4),
                       Text('Fermi level', font_size=22, color=YELLOW_).next_to(ax.c2p(0.35, 0), UP, buff=0.08).align_to(ax.c2p(0.35, 0), RIGHT),
                       MathTex('K', font_size=38).next_to(ax.c2p(0, -2.5), DOWN, buff=0.12),
                       Text('Bands near K', font_size=24).next_to(ax, UP, buff=0.1),
                       *[Text(f'{e} eV'.replace('-', '−'), font_size=20, color=SOFT).next_to(ax.c2p(-0.35, e), LEFT, buff=0.12) for e in (-2, 0, 2)])

        def bands(n):
            r, g = rows[n], VGroup()
            for m in (1, 2):
                d = np.linspace(-0.35, 0.35, 281)          # finer than the data, so that the line can stop at the frame
                e = np.interp(d, r['d'], np.array(r['bands'])[:, m])
                g.add(VMobject(color=INK, stroke_width=6).set_points_as_corners([ax.c2p(a, x) for a, x in zip(d, e) if abs(x) <= 2.5]))
            g.add(Dot(ax.c2p(0, r['dirac'] - r['ef']), radius=0.12, color=YELLOW_ if r['hasK'] else HOT))
            return g

        kl = MathTex('K', font_size=44).next_to(K, RIGHT, buff=0.3)
        self.play(FadeIn(hexa, kl))
        n = 8
        pts, ring = mesh(n), Circle(radius=0.22, color=HOT, stroke_width=6).move_to(K)
        name = Text('8 × 8 mesh', font_size=30).next_to(hexa, UP, buff=0.22)
        self.play(FadeIn(pts), FadeIn(name))
        t = say(self, 'The mesh samples the zone. This one has 8 points along each vector', None, 1)
        self.play(Create(ring))
        t = say(self, 'No point falls on K, where the bands of graphene touch', t, 0.8)
        self.play(FadeIn(ax, frame))
        cur = bands(n)
        self.play(Create(cur[0]), Create(cur[1]), FadeIn(cur[2]))
        t = say(self, f'So the program sees a gap of {rows[8]["meshgap"]:.1f} eV and puts the Fermi level inside it', t, 1.6)

        def go(n, wait):
            nonlocal pts, name, cur
            hit = rows[n]['hasK']
            p2, b2_, nm = mesh(n), bands(n), Text(f'{n} × {n} mesh', font_size=30).next_to(hexa, UP, buff=0.22)
            self.play(FadeOut(pts), FadeIn(p2), FadeOut(name), FadeIn(nm), ring.animate.set_color(YELLOW_ if hit else HOT),
                      Transform(cur, b2_), run_time=0.9)
            pts, name = p2, nm
            self.wait(wait)
        t = say(self, 'With 9 points, one of them is exactly K. The Fermi level lands on the crossing', t, 0)
        go(9, 2.2)
        t = say(self, 'A denser mesh is not always better: 10 and 11 miss K again', t, 0)
        go(10, 1.4)
        go(11, 1.4)
        t = say(self, 'K sits at (⅓, ⅓), so every multiple of 3 hits it', t, 0)
        go(12, 1.6)
        go(15, 1.6)
        say(self, 'The bands keep their shape all the time. Only their place against the Fermi level moves', t, 2.6)


class ForcesAndPressure(Scene):
    """Slope with the atom position = force; slope with the cell = pressure; and the cutoff."""

    def construct(self):
        d = np.array(json.loads((HERE / 'data' / 'silicon_displacement.json').read_text()))
        x, e, f = d[:, 0], d[:, 1] - d[:, 1].min(), d[:, 2]
        ax = Axes(x_range=[-0.36, 0.36, 0.12], y_range=[0, 1.3, 0.5], x_length=9, y_length=4.2, tips=False,
                  axis_config=dict(color=SOFT, stroke_width=2, include_ticks=False)).move_to(UP * 0.95)
        lab = VGroup(Text('position of one atom', font_size=26, color=SOFT).next_to(ax, DOWN, buff=0.15),
                     Text('energy', font_size=26, color=SOFT).next_to(ax.y_axis.get_end(), LEFT, buff=0.2))
        fit = np.polyfit(x, e, 6)
        curve = ax.plot(lambda t: float(np.polyval(fit, t)), x_range=[-0.35, 0.35, 0.01], color=INK, stroke_width=6)
        self.play(FadeIn(ax, lab), Create(curve))
        t = say(self, 'Move one atom of silicon, and the energy rises', None, 0.8)
        T = ValueTracker(-0.32)

        def height(t):
            return float(np.polyval(fit, t))

        def slope(t):
            return float(np.polyval(np.polyder(fit), t))
        ball = always_redraw(lambda: Dot(ax.c2p(T.get_value(), height(T.get_value())), radius=0.17, color=YELLOW_))

        def arrow():
            t = T.get_value()
            F = -slope(t)
            p = ax.c2p(t, height(t)) + UP * 0.38
            q = p + RIGHT * F * 0.42
            return Arrow(p, q, buff=0, color=HOT, stroke_width=9, max_tip_length_to_length_ratio=0.3) if abs(F) > 0.25 else VGroup()

        def number():
            F = -slope(T.get_value())
            return Text('force ' + (f'{F:+.1f}'.replace('-', '−') if abs(F) > 0.05 else '0') + ' eV/Å', font_size=30, color=HOT).move_to(ax.c2p(0.18, 1.1))
        num = always_redraw(number)
        arr = always_redraw(arrow)
        self.play(FadeIn(ball), FadeIn(num))
        self.add(arr)
        t = say(self, 'The force is the slope, and it points downhill', t, 1)
        t = say(self, 'A relaxation follows it until the force is zero', t, 0)
        self.play(T.animate.set_value(0.0), run_time=3)
        self.wait(0.8)
        self.play(FadeOut(ax, lab, curve, ball, num), run_time=0.6)
        self.remove(arr)

        v = json.loads((HERE / 'data' / 'diamond_volume.json').read_text())
        lo, hi = np.array(v['low']['rows']), np.array(v['high']['rows'])
        ay = Axes(x_range=[3.38, 3.76, 0.1], y_range=[0, 480, 100], x_length=9.6, y_length=4.2, tips=False,
                  axis_config=dict(color=SOFT, stroke_width=2, include_ticks=False)).move_to(UP * 0.95)
        lab2 = VGroup(Text('size of the cell', font_size=26, color=SOFT).next_to(ay, DOWN, buff=0.15),
                      Text('energy', font_size=26, color=SOFT).next_to(ay.y_axis.get_end(), LEFT, buff=0.2))
        eh = (hi[:, 1] - hi[:, 1].min()) * 1000
        el = (lo[:, 1] - lo[:, 1].min()) * 1000
        fh = np.polyfit(hi[:, 0] - 3.57, eh, 4)
        good = ay.plot(lambda a: float(np.polyval(fh, a - 3.57)), x_range=[3.4, 3.74, 0.005], color=INK, stroke_width=6)
        self.play(FadeIn(ay, lab2), Create(good))
        gl = Text(f'cutoff {v["high"]["ecut"]} eV', font_size=26).next_to(ay.c2p(3.74, eh[-1]), UP, buff=0.12).shift(LEFT * 0.5)
        self.play(FadeIn(gl))
        t = say(self, 'Now squeeze the whole cell of diamond. The slope of this curve is the pressure', t, 1.6)
        bad = VGroup(VMobject(color=HOT, stroke_width=5).set_points_as_corners([ay.c2p(a, y) for a, y in zip(lo[:, 0], el)]),
                     *[Dot(ay.c2p(a, y), radius=0.07, color=HOT) for a, y in zip(lo[:, 0], el)])
        bl = Text(f'cutoff {v["low"]["ecut"]} eV', font_size=26, color=HOT).next_to(ay.c2p(lo[0, 0], el[0]), RIGHT, buff=0.3)
        self.play(Create(bad), run_time=1.6)
        self.play(FadeIn(bl))
        t = say(self, 'With a low cutoff the curve is ragged: plane waves drop in and out of the basis', t, 1.8)
        i = int(np.argmin(abs(hi[:, 0] - 3.56)))
        a0 = hi[i, 0]
        mark = DashedLine(ay.c2p(a0, 0), ay.c2p(a0, 330), color=YELLOW_, stroke_width=3)
        box = VGroup(Text(f'at {a0:.2f} Å', font_size=24, color=YELLOW_),
                     Text(f'{v["high"]["ecut"]} eV:  {hi[i, 2]:+.0f} GPa'.replace('-', '−'), font_size=28),
                     Text(f'{v["low"]["ecut"]} eV:  {lo[i, 2]:+.0f} GPa'.replace('-', '−'), font_size=28, color=HOT)).arrange(DOWN, buff=0.14, aligned_edge=LEFT).next_to(ay.c2p(a0, 330), RIGHT, buff=0.2)
        self.play(Create(mark), FadeIn(box))
        t = say(self, 'The pressure read from it is badly wrong, and a relaxed cell would get the wrong size', t, 2.4)
        say(self, 'So choose the cutoff from the pressure, not from the energy', t, 2.4)


class OneZoneIsEnough(Scene):
    """Two waves whose k differs by a reciprocal lattice vector agree at every atom."""

    def construct(self):
        a, x0, amp, top = 1.0, -6.0, 0.95, 1.75
        xs = np.arange(13) * a + x0

        def wave(k, color, width=5, opacity=1):
            """cos(2 pi k x / a) for k in units of 2 pi / a"""
            return FunctionGraph(lambda x: top + amp * np.cos(TAU * k * (x - x0) / a), x_range=[-6.5, 6.5, 0.01], color=color, stroke_width=width, stroke_opacity=opacity)

        row = VGroup(*[Dot([x, top, 0], radius=0.07, color=SOFT) for x in xs])
        axis = Line([-6.5, top, 0], [6.5, top, 0], color=SOFT, stroke_width=1.5, stroke_opacity=0.6)
        size = VGroup(DoubleArrow([xs[5], top - 1.35, 0], [xs[6], top - 1.35, 0], buff=0, color=SOFT, stroke_width=3, tip_length=0.15),
                      MathTex('a', font_size=36, color=SOFT).move_to([(xs[5] + xs[6]) / 2, top - 1.62, 0]))
        self.play(Create(axis), FadeIn(row), FadeIn(size), run_time=0.9)
        t = say(self, 'A row of atoms', None, 0.5)

        k = ValueTracker(0.0)
        live = always_redraw(lambda: wave(k.get_value(), YELLOW_))
        grow = ValueTracker(0.0)

        def samples():
            """White dots on the wave, each joined to its atom. With grow = 0 they still lie on the atoms."""
            g, out = grow.get_value(), VGroup()
            for i, x in enumerate(xs):
                tip = [x, top + g * amp * np.cos(TAU * k.get_value() * i), 0]
                out.add(VGroup(Line([x, top, 0], tip, color=INK, stroke_width=3), Dot(tip, radius=0.07 + 0.04 * g, color=INK)))
            return out
        # the axis of k, from -1.5 to 1.5
        s, y = 3.1, -1.35
        kx = NumberLine(x_range=[-1.55, 1.55, 0.5], length=3.1 * s, color=SOFT, stroke_width=2, include_tip=False, tick_size=0.07).move_to([0, y, 0])
        at = lambda q: kx.n2p(q)
        names = VGroup(*[MathTex(tex, font_size=38, color=SOFT).next_to(at(q), DOWN, buff=0.24) for q, tex in
                         [(-1, r'-\tfrac{2\pi}{a}'), (-0.5, r'-\tfrac{\pi}{a}'), (0, '0'), (0.5, r'\tfrac{\pi}{a}'), (1, r'\tfrac{2\pi}{a}')]])
        kn = MathTex('k', font_size=38).next_to(kx, RIGHT, buff=0.2)
        mark = always_redraw(lambda: Dot(at(k.get_value()), radius=0.12, color=YELLOW_))
        t = say(self, 'An electron is a wave. Its wave vector k says how fast it wiggles', t, 0.1)
        self.play(Create(kx), FadeIn(names, kn, mark), Create(live), run_time=1)
        self.play(k.animate.set_value(0.3), run_time=2.2)
        t = say(self, 'The crystal only feels the wave at its atoms: the white dots', t, 0.1)
        # made here, not earlier: an always_redraw object shows its first state until its first animation ends
        heights = always_redraw(samples)
        self.add(heights)
        self.play(grow.animate.set_value(1), run_time=1.2)
        self.wait(1.1)

        old = wave(0.3, YELLOW_, 5, 0.55)
        ghosts = VGroup(*[Dot([x, top + amp * np.cos(TAU * 0.3 * i), 0], radius=0.17, color=YELLOW_, fill_opacity=0, stroke_width=3) for i, x in enumerate(xs)])
        stay = Dot(at(0.3), radius=0.12, color=YELLOW_)
        live2 = always_redraw(lambda: wave(k.get_value(), HOT))
        mark2 = always_redraw(lambda: Dot(at(k.get_value()), radius=0.12, color=HOT))
        t = say(self, 'Make k larger. The dots leave their places ...', t, 0.1)
        self.add(old, stay)
        self.remove(live, mark)
        self.play(FadeIn(ghosts, live2, mark2), run_time=0.5)
        self.add(heights)
        self.play(k.animate.set_value(0.85), run_time=2.6)
        t = say(self, '... and come back to them after one step of 2π/a', t, 0.1)
        self.play(k.animate.set_value(1.3), run_time=2.6)
        self.wait(0.5)
        jump = CurvedArrow(at(0.3) + UP * 0.18, at(1.3) + UP * 0.18, angle=-1.0, color=INK, stroke_width=4, tip_length=0.2)
        jl = MathTex(r'+\,\tfrac{2\pi}{a}', font_size=34).next_to(jump, UP, buff=0.08)
        t = say(self, 'Two different waves, the same value at every atom. For the crystal they are one', t, 0.1)
        self.play(Create(jump), FadeIn(jl))
        eq = MathTex(r'e^{i(k+2\pi/a)\,na} = e^{ikna}\,e^{2\pi i n} = e^{ikna}', font_size=40).move_to([-3.6, y + 1.05, 0])
        self.play(Write(eq), run_time=1.2)
        self.wait(1.8)

        zone = Rectangle(width=s, height=0.36, stroke_width=0, fill_color=YELLOW_, fill_opacity=0.35).move_to(at(0))
        t = say(self, 'So one stretch of length 2π/a holds every wave once: the first Brillouin zone', t, 0.1)
        self.play(FadeOut(jump, jl, eq), FadeIn(zone))
        third = Dot(at(-0.7), radius=0.12, color=HOT)
        self.play(FadeIn(third, scale=2))
        arrows = VGroup(CurvedArrow(at(1.3) + UP * 0.2, at(0.3) + UP * 0.2, angle=1.0, color=HOT, stroke_width=4, tip_length=0.2),
                        CurvedArrow(at(-0.7) + UP * 0.2, at(0.3) + UP * 0.2, angle=-1.0, color=HOT, stroke_width=4, tip_length=0.2))
        self.play(Create(arrows), run_time=1)
        self.wait(1.4)

        # the band of a chain: it repeats, so one zone shows it all
        self.play(FadeOut(live2, old, ghosts, heights, row, axis, size, arrows, third, mark2, stay))
        curve = lambda lo, hi, c, o=1: ParametricFunction(lambda q: at(q) + UP * (2.35 - 1.15 * np.cos(TAU * q)), t_range=[lo, hi, 0.01], color=c, stroke_width=6, stroke_opacity=o)
        side = VGroup(curve(-1.55, -0.5, SOFT, 0.5), curve(0.5, 1.55, SOFT, 0.5))
        mid = curve(-0.5, 0.5, YELLOW_)
        en = Text('energy', font_size=26, color=SOFT).move_to([-5.7, 1.6, 0])
        t = say(self, 'The energies repeat too', t, 0.1)
        self.play(Create(side[0]), run_time=0.7)
        self.play(Create(mid), run_time=0.7)
        self.play(Create(side[1]), FadeIn(en), run_time=0.7)
        tall = Rectangle(width=s, height=3.5, stroke_width=0, fill_color=YELLOW_, fill_opacity=0.13).move_to([0, y + 1.93, 0])
        t = say(self, 'That is why a band plot stops at the edge of the zone', t, 0.1)
        self.play(FadeIn(tall), side.animate.set_stroke(opacity=0.18))
        self.wait(1.7)
        n = 12
        ticks = VGroup(*[Line(at(-0.5 + (i + 1) / n) + DOWN * 0.16, at(-0.5 + (i + 1) / n) + UP * 0.16, color=INK, stroke_width=4) for i in range(n)])
        dots = VGroup(*[Dot(at(q) + UP * (2.35 - 1.15 * np.cos(TAU * q)), radius=0.1, color=INK) for q in (-0.5 + (i + 1) / n for i in range(n))])
        t = say(self, 'A ring of 12 cells allows 12 values of k in the zone, one for each cell', t, 0.1)
        self.play(LaggedStart(*[FadeIn(VGroup(u, v)) for u, v in zip(ticks, dots)], lag_ratio=0.08), run_time=1.6)
        self.wait(2)
        say(self, 'A k-mesh in GPAW is exactly this: the waves of a crystal with that many cells', t, 2.8)


class CrossOrAvoid(Scene):
    """The von Neumann-Wigner rule: a 2 x 2 matrix, a mirror, and the bands of graphene."""

    def construct(self):
        ax = Axes(x_range=[-1.5, 1.5], y_range=[-1.7, 1.7], x_length=7.4, y_length=4.7, tips=False,
                  axis_config=dict(color=SOFT, stroke_width=2, include_ticks=False)).shift(LEFT * 2.5 + UP * 0.95)
        lab = VGroup(Text('energy', font_size=24, color=SOFT).next_to(ax.y_axis.get_end(), RIGHT, buff=0.15),
                     Text('along the path', font_size=24, color=SOFT).next_to(ax.x_axis.get_end(), DOWN, buff=0.15).shift(LEFT * 0.7))
        v = ValueTracker(0.0)
        c1, c2 = ManimColor(YELLOW_), ManimColor(HOT)

        def bands():
            w, out, xs = v.get_value(), VGroup(), np.linspace(-1.5, 1.5, 91)
            for sign in (1, -1):
                for p, q in zip(xs[:-1], xs[1:]):
                    d = (p + q) / 2
                    r = np.hypot(d, w)
                    share = (1 + sign * d / r) / 2 if r > 1e-9 else 0.5      # weight of state 1 in this band
                    out.add(Line(ax.c2p(p, sign * np.hypot(p, w)), ax.c2p(q, sign * np.hypot(q, w)), stroke_width=7,
                                 color=interpolate_color(c2, c1, share)))
            return out
        live = always_redraw(bands)
        self.play(Create(ax), FadeIn(lab), run_time=0.8)
        l1 = ax.plot(lambda x: x, x_range=[-1.5, 1.5], color=YELLOW_, stroke_width=7)
        l2 = ax.plot(lambda x: -x, x_range=[-1.5, 1.5], color=HOT, stroke_width=7)
        self.play(Create(l1), Create(l2), run_time=1.2)
        t = say(self, 'Two electron states. Along a path their energies come together', None, 1)
        H = MathTex(r'H = \begin{pmatrix} \Delta & v \\ v & -\Delta \end{pmatrix}', font_size=46).move_to([4.6, 2.3, 0])
        E = MathTex(r'E = \pm\sqrt{\Delta^2 + v^2}', font_size=46).move_to([4.6, 0.9, 0])
        self.play(Write(H), run_time=0.9)
        t = say(self, 'Δ is half the distance of the two energies. v says how strongly the states mix', t, 0.8)
        self.remove(l1, l2)
        self.add(live)
        self.play(Write(E), run_time=0.8)
        num = always_redraw(lambda: MathTex(f'2v = {2 * v.get_value():.2f}', font_size=40, color=YELLOW_).move_to([4.6, -0.2, 0]))
        gap = always_redraw(lambda: DoubleArrow(ax.c2p(0, -v.get_value()), ax.c2p(0, v.get_value()), buff=0, color=INK, stroke_width=4, tip_length=0.16) if v.get_value() > 0.12 else VGroup())
        self.add(num, gap)
        t = say(self, 'As soon as they mix, the levels push each other apart', t, 0.1)
        self.play(v.animate.set_value(0.45), run_time=2.4)
        self.wait(0.7)
        t = say(self, 'Follow the colours: the two bands swap their character and never touch', t, 1.8)
        t = say(self, 'To touch, Δ and v must both be zero. That is two conditions, and a path has one knob', t, 2.4)

        # a mirror decides that v = 0
        self.play(FadeOut(E, num), FadeOut(gap), run_time=0.4)
        mirror = DashedLine([2.9, -0.6, 0], [6.9, -0.6, 0], color=SOFT, stroke_width=3)
        ml = Text('mirror', font_size=22, color=SOFT).next_to(mirror, UP, buff=0.06).align_to(mirror, RIGHT)
        even = VGroup(Ellipse(width=0.62, height=0.36, stroke_width=0, fill_color=YELLOW_, fill_opacity=1).move_to([3.55, -0.6, 0]),
                      Ellipse(width=0.62, height=0.36, stroke_width=0, fill_color=YELLOW_, fill_opacity=0.35).move_to([4.17, -0.6, 0]))
        odd = VGroup(Ellipse(width=0.42, height=0.62, stroke_width=0, fill_color=HOT, fill_opacity=1).move_to([5.35, -0.27, 0]),
                     Ellipse(width=0.42, height=0.62, stroke_width=0, fill_color=HOT, fill_opacity=0.35).move_to([5.35, -0.93, 0]))
        names = VGroup(Text('even', font_size=24, color=YELLOW_).move_to([3.86, -1.35, 0]), Text('odd', font_size=24, color=HOT).move_to([5.35, -1.55, 0]))
        t = say(self, 'Now let a mirror tell the two states apart: one is even, one is odd', t, 0.1)
        self.play(Create(mirror), FadeIn(ml, even, odd, names), run_time=1)
        rule = MathTex(r'v = \langle 1|H|2\rangle = -\langle 1|H|2\rangle = 0', font_size=38).move_to([4.35, 0.75, 0])
        self.play(Write(rule), run_time=1)
        self.play(v.animate.set_value(0.0), run_time=2)
        t = say(self, 'Then v is zero everywhere, and the bands may cross', t, 1.8)
        self.play(FadeOut(live, ax, lab, H, rule, mirror, ml, even, odd, names))

        # graphene, sigma and pi bands
        data = load('crossing')
        gx = Axes(x_range=[-1.5, 1.72], y_range=[-12, 2], x_length=9.2, y_length=4.9, tips=False,
                  axis_config=dict(color=SOFT, stroke_width=2, include_ticks=False)).shift(UP * 0.85 + LEFT * 0.9)

        def real(key):
            d, g = data[key], VGroup()
            e, o = np.array(d['e'], dtype=float), np.array(d['odd']) / 100
            for n in range(e.shape[1]):
                for i in range(0, len(d['x']) - 2, 2):
                    p, q = e[i, n], e[i + 2, n]
                    if np.isnan(p) or np.isnan(q) or max(p, q) > 2 or min(p, q) < -12:
                        continue
                    g.add(Line(gx.c2p(d['x'][i], p), gx.c2p(d['x'][i + 2], q), stroke_width=5, color=interpolate_color(ManimColor('#4CC3D6'), c2, o[i + 1, n])))
            return g
        flat, bent = real('flat'), real('buckled')
        marks = VGroup(*[Text(s, font_size=30, weight=BOLD).move_to(gx.c2p(x, -12.7)) for s, x in [('M', data['flat']['x'][0]), ('Γ', 0), ('K', data['flat']['x'][-1])]])
        lines = VGroup(*[Line(gx.c2p(x, -12), gx.c2p(x, 2), color=SOFT, stroke_width=1.5) for x in (data['flat']['x'][0], 0, data['flat']['x'][-1])])
        key = VGroup(Text('σ, even', font_size=26, color='#4CC3D6'), Text('π, odd', font_size=26, color=HOT)).arrange(DOWN, buff=0.25, aligned_edge=LEFT).move_to([5.4, 2.4, 0])
        t = say(self, 'Real bands: flat graphene, computed with GPAW', t, 0.1)
        self.play(FadeIn(lines, marks, key), FadeIn(flat), run_time=1.2)
        x, e = np.array(data['flat']['x']), np.array(data['flat']['e'], dtype=float)
        k = np.arange(90, 125)                                            # the crossing on the way from Gamma to K
        b = np.array(data['buckled']['e'], dtype=float)
        i = k[np.argmin(b[k, 2] - b[k, 1])]
        ring = Circle(radius=0.36, color=YELLOW_, stroke_width=5).move_to(gx.c2p(x[i], (b[i, 1] + b[i, 2]) / 2))
        self.play(Create(ring))
        t = say(self, 'The sheet is its own mirror image. σ and π pass through each other', t, 1.8)
        t = say(self, 'Lift every second atom by 0.3 Å. The mirror is gone', t, 0.1)
        self.play(FadeOut(flat), FadeIn(bent), run_time=1.6)
        g = Text(f'gap {data["buckled"]["sigmapi"]:.2f} eV', font_size=30, color=YELLOW_).next_to(ring, DOWN, buff=0.45).shift(LEFT * 0.72)
        self.play(FadeIn(g))
        self.wait(1.6)
        t = say(self, 'Same symmetry: they avoid each other. Different symmetry: they may cross', t, 2.4)
        say(self, 'John von Neumann and Eugene Wigner, 1929', t, 1.8)


class CellUnderPressure(Scene):
    """Bulk MoS2 from 0 to 20 GPa: the cell gets flatter and its Brillouin zone gets taller."""

    def construct(self):
        data = load('pressure')
        rows = data['rows']
        P = [q['p'] for q in rows]
        from scipy.interpolate import PchipInterpolator
        fine = np.linspace(0, 20, 401)
        table = {k: PchipInterpolator(P, [q[k] for q in rows])(fine) for k in 'acz'}
        f = {k: lambda x, y=table[k]: np.interp(x, fine, y) for k in 'acz'}
        p = ValueTracker(0.0)

        def flat(x, y, z, turn, tilt):
            """Parallel projection of a point in space."""
            u, w = x * np.cos(turn) - y * np.sin(turn), x * np.sin(turn) + y * np.cos(turn)
            return np.array([u, z * np.cos(tilt) + w * np.sin(tilt), 0])

        def hexcell(a, c):
            return np.array([[a, 0, 0], [-a / 2, a * np.sqrt(3) / 2, 0], [0, 0, c]])

        CELL, ZONE = np.array([-3.9, 0.95, 0]), np.array([3.4, 1.05, 0])
        sc, sz = 0.36, 2.0
        tc, tz = (0.42, 0.13), (0.30, 0.42)

        def cell_lines(a, c, dashed=False):
            M = hexcell(a, c)
            corner = lambda i, j, k: CELL + sc * flat(*((np.array([i, j, k]) - 0.5) @ M), *tc)
            e = []
            for i, j in [(0, 0), (1, 0), (0, 1), (1, 1)]:
                e.append((corner(i, j, 0), corner(i, j, 1)))
            for k in (0, 1):
                for u, w in [((0, 0), (1, 0)), ((1, 0), (1, 1)), ((1, 1), (0, 1)), ((0, 1), (0, 0))]:
                    e.append((corner(*u, k), corner(*w, k)))
            return VGroup(*[(DashedLine(q, r, color=SOFT, stroke_width=2, dash_length=0.09) if dashed else Line(q, r, color=INK, stroke_width=3)) for q, r in e])

        def atoms(a, c, z):
            M = hexcell(a, c)
            pos = [(1 / 3, 2 / 3, 0.25, 1), (2 / 3, 1 / 3, 0.75, 1), (2 / 3, 1 / 3, 0.5 - z, 0), (2 / 3, 1 / 3, z, 0), (1 / 3, 2 / 3, 0.5 + z, 0), (1 / 3, 2 / 3, 1 - z, 0)]
            place = lambda u, v, w: CELL + sc * flat(*((np.array([u, v, w]) - 0.5) @ M), *tc)
            g = VGroup()
            for u, v, w, mo in pos:
                if mo:
                    for u2, v2, w2, mo2 in pos:
                        if not mo2 and abs(w2 - w) < 0.2:
                            g.add(Line(place(u, v, w), place(u2, v2, w2), color=SOFT, stroke_width=5))
            for u, v, w, mo in pos:
                g.add(Dot(place(u, v, w), radius=0.21 if mo else 0.15, color='#54B6BA' if mo else YELLOW_))
            return g

        def zone_lines(a, c, dashed=False):
            K, h = 4 * PI / 3 / a, PI / c
            ring = lambda s: [ZONE + sz * flat(K * np.cos(t), K * np.sin(t), s * h, *tz) for t in np.arange(6) * PI / 3]
            up, dn = ring(1), ring(-1)
            e = [(up[i], up[(i + 1) % 6]) for i in range(6)] + [(dn[i], dn[(i + 1) % 6]) for i in range(6)] + [(up[i], dn[i]) for i in range(6)]
            back = [6 + i for i in range(6) if (dn[i][1] + dn[(i + 1) % 6][1]) / 2 > ZONE[1] - sz * h * np.cos(tz[1])]
            g = VGroup()
            if not dashed:
                g.add(Polygon(*up, stroke_width=0, fill_color=INK, fill_opacity=0.16))
            for i, (q, r) in enumerate(e):
                hidden = i in back or (i >= 12 and dn[i - 12][1] > ZONE[1] - sz * h * np.cos(tz[1]))
                g.add(DashedLine(q, r, color=SOFT, stroke_width=2, dash_length=0.09) if dashed else Line(q, r, color=INK, stroke_width=3, stroke_opacity=0.35 if hidden else 1))
            return g
        a0, c0, z0 = (float(f[k](0)) for k in 'acz')
        now = lambda: tuple(float(f[k](p.get_value())) for k in 'acz')
        cell = always_redraw(lambda: cell_lines(*now()[:2]))
        inside = always_redraw(lambda: atoms(*now()))
        zone = always_redraw(lambda: zone_lines(*now()[:2]))
        h1 = Text('Unit cell of MoS₂', font_size=30, weight=BOLD).move_to([CELL[0], 3.65, 0])
        h2 = Text('Brillouin zone', font_size=30, weight=BOLD).move_to([ZONE[0], 3.65, 0])

        def numbers():
            a, c, _ = now()
            pc = lambda x, y: '' if p.get_value() < 0.05 else f'  ({100 * (x / y - 1):+.1f} %)'.replace('-', '−')
            left = VGroup(Text(f'a = {a:.3f} Å{pc(a, a0)}', font_size=25), Text(f'c = {c:.2f} Å{pc(c, c0)}', font_size=25)).arrange(DOWN, buff=0.12, aligned_edge=LEFT).move_to([CELL[0], -1.95, 0])
            right = VGroup(Text(f'width 4π/3a = {4 * PI / 3 / a:.3f} Å⁻¹{pc(a0, a)}', font_size=25), Text(f'height π/c = {PI / c:.3f} Å⁻¹{pc(c0, c)}', font_size=25)).arrange(DOWN, buff=0.12, aligned_edge=LEFT).move_to([ZONE[0], -1.95, 0])
            return VGroup(left, right)
        nums = always_redraw(numbers)

        def spacing():
            a, c, z = now()
            y = [CELL[1] + sc * w * c * np.cos(tc[1]) for w in (-z, z)]
            x = CELL[0] + 1.02
            return VGroup(*[Line(q, r, color=HOT, stroke_width=4) for q, r in [((x, y[0], 0), (x, y[1], 0)), ((x - 0.12, y[0], 0), (x, y[0], 0)), ((x - 0.12, y[1], 0), (x, y[1], 0))]],
                          Text(f'{2 * z * c:.2f} Å', font_size=26, color=HOT).next_to([x, sum(y) / 2, 0], RIGHT, buff=0.15))
        space = always_redraw(spacing)
        gauge = always_redraw(lambda: Text(f'{p.get_value():.0f} GPa', font_size=40, weight=BOLD, color=YELLOW_).move_to([0, 3.6, 0]))
        self.play(FadeIn(cell, inside, h1), run_time=1)
        t = say(self, 'Two layers in every cell, held together only weakly', None, 0.1)
        self.play(FadeIn(space))
        self.wait(0.9)
        self.play(FadeIn(zone, h2, nums, gauge), run_time=1)
        t = say(self, 'The cell is tall, so its Brillouin zone is flat', t, 1.3)
        self.add(cell_lines(a0, c0, True), zone_lines(a0, c0, True))
        t = say(self, 'Now press from all sides', t, 0.1)
        self.play(p.animate.set_value(20), run_time=6, rate_func=smooth)
        self.wait(0.8)
        t = say(self, 'The layers come closer: c shrinks by 11 %, a only by 4 %', t, 2)
        t = say(self, 'The zone does the opposite: it grows most where the crystal shrinks most', t, 2)
        self.play(p.animate.set_value(0), run_time=2.2)
        self.play(p.animate.set_value(20), run_time=2.6)
        say(self, 'K stays the point (1/3, 1/3, 0), but its length in Å⁻¹ changes', t, 2.6)


class ThreeWaysToStore(Scene):
    """One wave of a row of atoms, kept as plane waves, on a grid, and as atomic orbitals."""

    def construct(self):
        d = json.loads((HERE / 'data' / 'bases.json').read_text())
        xs, a, unit, base, amp = np.array(d['x']), d['a'], 1.25, 1.15, 1.15
        X = lambda x: (x - a) * unit
        P = lambda x, y: np.array([X(x), base + amp * y, 0])
        PW, FD, LC = '#4FB6FF', HOT, '#C9A2FF'

        def curve(y, color, width=5, opacity=1.0):
            c = VMobject(color=color, stroke_width=width, stroke_opacity=opacity)
            return c.set_points_as_corners([P(x, v) for x, v in zip(xs, y)])

        def number(text, color=INK, size=30):
            return Text(text, font_size=size, color=color)

        axis = Line(P(-a, 0), P(3 * a, 0), color=SOFT, stroke_width=1.5, stroke_opacity=0.6)
        atoms = VGroup(*[Dot(P(i * a, 0), radius=0.13, color=SOFT) for i in range(-1, 4)])
        true = curve(d['exact']['y'], INK, 9, 0.45)
        self.play(FadeIn(axis, atoms), run_time=0.7)
        t = say(self, 'An electron in a row of atoms. Its wave has a value at every point', None, 0)
        self.play(Create(true), run_time=1.8)
        t = say(self, 'A computer can only keep a list of numbers. GPAW knows three ways to make one', t, 0.3)
        tabs = VGroup(*[Text(n, font_size=32, color=c, weight='SEMIBOLD') for n, c in [('Plane waves', PW), ('Grid', FD), ('Atomic orbitals', LC)]])
        for tab, x in zip(tabs, (-4.4, 0, 4.4)):
            tab.move_to([x, 3.35, 0])
        self.play(LaggedStart(*[FadeIn(q, shift=DOWN * 0.2) for q in tabs], lag_ratio=0.3), run_time=1.2)
        self.wait(1)

        # 1. plane waves
        def only(i):
            return [q.animate.set_opacity(1 if j == i else 0.35) for j, q in enumerate(tabs)]
        t = say(self, 'Plane waves: add up regular waves until the sum is right', t, 0)
        level, wide = -2.35, 8.9
        E = lambda e: -6.1 + np.sqrt(e / 210) * wide
        T = 3.8099821
        bars, energies = VGroup(), []
        for g, c in sorted(d['pw'][-1]['waves'], key=lambda w: T * (d['k'] + w[0])**2):
            e = T * (d['k'] + g)**2
            energies.append(e)
            bars.add(Rectangle(width=0.42, height=max(1.75 * c, 0.05), stroke_width=2, stroke_color=PW, fill_color=PW, fill_opacity=0).move_to([E(e), level, 0], aligned_edge=DOWN))
        floor = Line([-6.5, level, 0], [3.1, level, 0], color=SOFT, stroke_width=2)
        name = Text('kinetic energy of each wave', font_size=22, color=SOFT).next_to(floor, DOWN, buff=0.16, aligned_edge=RIGHT)
        self.play(*only(0), FadeIn(floor, bars, name), run_time=0.8)
        cut = DashedLine([E(10), level - 0.06, 0], [E(10), level + 1.55, 0], color=YELLOW_, stroke_width=4)
        sign = Text('cutoff', font_size=26, color=YELLOW_).next_to(cut, UP, buff=0.08)
        first = d['pw'][0]
        now = curve(first['y'], PW, 5)
        self.play(Create(cut), FadeIn(sign), Create(now), bars[0].animate.set_fill(opacity=0.9), run_time=1)
        off = lambda s: VGroup(Text(f"{s['size']} wave{'s' if s['size'] > 1 else ''}", font_size=34, weight='BOLD'),
                               number(f"{1000 * (s['e'] - d['exact']['e']):+,.0f} meV")).arrange(DOWN, buff=0.18).move_to([4.9, -1.5, 0])
        note = off(first)
        self.play(FadeIn(note))
        self.wait(0.6)
        t = say(self, 'The cutoff energy says how many of them you take', t, 0)
        for s in d['pw'][1:4]:
            n, new = s['size'], off(s)
            self.play(cut.animate.move_to([E(s['cut']), cut.get_center()[1], 0]), sign.animate.set_x(E(s['cut'])),
                      Transform(now, curve(s['y'], PW, 5)), *[bars[i].animate.set_fill(opacity=0.9) for i in range(n)], FadeOut(note), FadeIn(new), run_time=1.3)
            note = new
            self.wait(0.5)
        t = say(self, 'More waves can only bring the energy closer. One number controls everything', t, 1.6)
        self.play(FadeOut(now, bars, floor, name, cut, sign, note), run_time=0.6)

        # 2. the grid
        t = say(self, 'Grid: keep the value at regular points', t, 0)
        fd = d['fd'][0]
        dots = VGroup(*[Dot(P(x, v), radius=0.085, color=FD) for x, v in fd['points']])
        stems = VGroup(*[Line(P(x, 0), P(x, v), color=FD, stroke_width=2, stroke_opacity=0.6) for x, v in fd['points']])
        self.play(*only(1), LaggedStart(*[FadeIn(VGroup(u, v)) for u, v in zip(stems, dots)], lag_ratio=0.03), run_time=1.6)
        i = 11
        ring = VGroup(*[Circle(radius=0.17, color=YELLOW_ if j else INK, stroke_width=4).move_to(dots[i + j]) for j in range(-3, 4)])
        rule = MathTex(r"\psi''(x) \approx \frac{1}{h^2}\sum_{n=-3}^{3} c_n\,\psi(x+nh)", font_size=44).move_to([0, -1.6, 0])
        t = say(self, 'The curvature, and so the kinetic energy, comes from the neighbours', t, 0)
        self.play(FadeIn(ring), Write(rule), run_time=1.4)
        self.wait(1.6)
        t = say(self, 'Now slide the atoms over the grid. Nothing real changes ...', t, 0)
        self.play(FadeOut(ring, rule), run_time=0.4)

        egg, h = d['egg'][0], d['egg'][0]['h']
        slide = ValueTracker(0.0)
        ys = np.array(d['exact']['y'])
        kk = d['k']

        def wave_at(x):
            """The real part of the wave, continued beyond the drawn piece (it repeats after four cells)"""
            return np.interp((x + a) % (4 * a) - a, xs, ys)
        points = np.arange(-a, 3 * a + 1e-6, h)
        moving = lambda: curve(wave_at(xs - slide.get_value()), INK, 9, 0.45)
        on_grid = lambda: VGroup(*[Dot(P(x, wave_at(x - slide.get_value())), radius=0.085, color=FD) for x in points])
        plot_x = lambda s: -4 + 8 * s / (2 * h)
        plot_y = lambda e: -2.35 + 1.25 * (e - min(egg['e'])) / (max(egg['e']) - min(egg['e']))
        shift = np.linspace(0, 2 * h, len(egg['e']))
        line = VMobject(color=YELLOW_, stroke_width=5).set_points_as_corners([[plot_x(s), plot_y(e), 0] for s, e in zip(shift, egg['e'])])
        frame = Line([-4.2, -2.45, 0], [4.2, -2.45, 0], color=SOFT, stroke_width=2)
        label = Text('energy', font_size=26, color=SOFT).move_to([-5.1, -1.7, 0])
        size = Text(f"{max(egg['e']) - min(egg['e']):.0f} meV", font_size=28, color=YELLOW_).move_to([5.2, -1.7, 0])
        self.play(FadeOut(stems, dots), FadeIn(frame, label), run_time=0.5)
        self.remove(true)
        live, gridded = always_redraw(moving), always_redraw(on_grid)
        body = always_redraw(lambda: VGroup(*[Dot(P(i * a + slide.get_value(), 0), radius=0.13, color=SOFT) for i in range(-1, 4) if i * a + slide.get_value() <= 3 * a + 0.05]))
        self.remove(atoms)
        self.add(live, body, gridded)
        ball = always_redraw(lambda: Dot([plot_x(slide.get_value()), plot_y(np.interp(slide.get_value(), shift, egg['e'])), 0], radius=0.11, color=INK))
        self.add(ball)
        self.play(slide.animate.set_value(2 * h), Create(line), run_time=4.5, rate_func=linear)
        t = say(self, '... but the energy goes up and down, like eggs in their box. A finer grid makes it flat', t, 0)
        self.play(FadeIn(size))
        self.wait(2.2)
        self.remove(live, body, gridded, ball)
        self.add(true, atoms)
        self.play(FadeOut(frame, label, line, size), run_time=0.5)

        # 3. orbitals
        t = say(self, 'Atomic orbitals: every atom brings a few shapes, each with its own weight', t, 0)
        sz, dzp = d['lcao']
        tone = [YELLOW_, LC, '#6FD6B8', '#FF9E80', YELLOW_, LC, '#6FD6B8']
        # one lane, each atom with its own shape
        parts = VGroup(*[curve(y, tone[j], 4) for j, y in enumerate(sz['parts'])])
        self.play(*only(2), true.animate.set_stroke(opacity=0.18), run_time=0.5)
        self.play(LaggedStart(*[Create(q) for q in parts], lag_ratio=0.12), run_time=2)
        self.wait(0.8)
        total = curve(sz['y'], LC, 6)
        note = number(f"1 orbital per atom: {1000 * (sz['e'] - d['exact']['e']):+.0f} meV").move_to([0, -1.6, 0])
        t = say(self, 'Added up, they make the wave. Only one number per atom, but the shape is not quite right', t, 0)
        self.play(parts.animate.set_stroke(opacity=0.35), true.animate.set_stroke(opacity=0.45), Create(total), FadeIn(note), run_time=1.4)
        self.wait(1.8)
        better = number(f"3 orbitals per atom: {1000 * (dzp['e'] - d['exact']['e']):+.0f} meV").move_to(note)
        t = say(self, 'Two more shapes per atom repair most of it. That is what the name dzp stands for', t, 0)
        self.play(Transform(total, curve(dzp['y'], LC, 6)), *[Transform(q, curve(y, tone[j], 4, 0.35)) for j, (q, y) in enumerate(zip(parts, dzp['parts']))],
                  FadeOut(note), FadeIn(better), run_time=1.6)
        self.wait(2)

        # silicon in GPAW
        self.play(FadeOut(parts, total, true, atoms, axis, better), *[q.animate.set_opacity(1) for q in tabs], run_time=0.7)
        t = say(self, 'Silicon in GPAW: so many numbers for one wave in one cell', t, 0)
        rows = [('1,036', 'cutoff 500 eV', 'crystals,\nstress and pressure'), ('4,096', 'spacing 0.2 Å', 'molecules,\nvery large jobs'), ('26', 'basis dzp', 'structures with\nhundreds of atoms')]
        cols = VGroup()
        for (big, how, use), x, c in zip(rows, (-4.4, 0, 4.4), (PW, FD, LC)):
            cols.add(VGroup(Text(big, font_size=74, color=c, weight='BOLD'), Text(how, font_size=28, color=SOFT)).arrange(DOWN, buff=0.28).move_to([x, 1.3, 0]))
        self.play(LaggedStart(*[FadeIn(c, shift=UP * 0.2) for c in cols], lag_ratio=0.35), run_time=1.6)
        self.wait(1.4)
        uses = VGroup(*[VGroup(*[Text(u, font_size=29) for u in use.split('\n')]).arrange(DOWN, buff=0.14).move_to([x, -0.9, 0]) for (_, _, use), x in zip(rows, (-4.4, 0, 4.4))])
        t = say(self, 'And this is what each of them is good for', t, 0)
        self.play(LaggedStart(*[FadeIn(u) for u in uses], lag_ratio=0.35), run_time=1.4)
        self.wait(3)


class WalkDownhill(Scene):
    """Five optimisers look for the lowest point of the same energy surface."""

    def construct(self):
        d = json.loads((HERE / 'data' / 'walks.json').read_text())
        x0, x1, y0, y1 = d['box']
        unit, middle = 2.72, np.array([-3.35, 0.72, 0])
        P = lambda x, y: middle + unit * np.array([x - (x0 + x1) / 2, y - (y0 + y1) / 2, 0])
        E = np.array(d['energy'])
        gx, gy = np.linspace(x0, x1, E.shape[1]), np.linspace(y0, y1, E.shape[0])
        COLOR = dict(descent='#B7A2FF', BFGS='#4FA3FF', BFGSLineSearch='#FF8A4C', GPMin='#2FD3A5', FIRE='#FFD24A')
        NAME = dict(descent='Steepest descent', BFGS='BFGS', BFGSLineSearch='BFGS + line search', GPMin='GPMin', FIRE='FIRE')
        levels = [0.01, 0.05, 0.15, 0.35, 0.7, 1.2, 2, 3.2, 5, 8]

        # the landscape: dark in the valley
        shade = np.clip(np.log(E / 4 * 200 + 1) / np.log(201), 0, 1)[::-1, :, None]
        pixels = (np.array([0, 34, 42]) + shade * np.array([12, 62, 68])).astype(np.uint8)
        land = ImageMobject(pixels).stretch_to_fit_width(unit * (x1 - x0)).stretch_to_fit_height(unit * (y1 - y0)).move_to(middle)
        land.set_resampling_algorithm(RESAMPLING_ALGORITHMS['cubic'])

        def height(table):
            """A function of two coordinates from a table, linear between its points"""
            def f(x, y):
                u = np.clip((x - x0) / (x1 - x0) * (len(gx) - 1), 0, len(gx) - 1.001)
                v = np.clip((y - y0) / (y1 - y0) * (len(gy) - 1), 0, len(gy) - 1.001)
                i, j = int(u), int(v)
                p, q = u - i, v - j
                return (1 - p) * (1 - q) * table[j, i] + p * (1 - q) * table[j, i + 1] + (1 - p) * q * table[j + 1, i] + p * q * table[j + 1, i + 1]
            return f

        def contours(table, color, width, opacity, at=levels):
            return VGroup(*[contour_lines(table, gx, gy, e, P, color, width, opacity) for e in at])
        rings = contours(E, SOFT, 1.6, 0.5)
        goal = VGroup(Line(LEFT * 0.12, RIGHT * 0.12), Line(DOWN * 0.12, UP * 0.12)).set_stroke(INK, 5).move_to(P(0, 0))
        for part in (land, rings, goal):
            part.shift(-middle[0] * RIGHT)
        self.play(FadeIn(land), Create(rings), run_time=1.6)
        t = say(self, 'The energy of a crystal is a landscape. Relaxing means finding the lowest point', None, 0.2)
        self.play(FadeIn(goal, scale=2))
        self.wait(1)
        self.play(*[part.animate.shift(middle[0] * RIGHT) for part in (land, rings, goal)], run_time=1)
        sx, sy = d['start']
        here = Dot(P(sx, sy), radius=0.13, color=YELLOW_)
        force = -np.array(d['slope'])
        arrow = Arrow(P(sx, sy), P(sx, sy) + 1.0 * np.array([*force, 0]) / np.linalg.norm(force), buff=0, color=YELLOW_, stroke_width=7, max_tip_length_to_length_ratio=0.25)
        t = say(self, 'You cannot see this map. One DFT run tells the height and the force at one point', t, 0)
        self.play(rings.animate.set_stroke(opacity=0.12), goal.animate.set_opacity(0.15), FadeIn(here), GrowArrow(arrow), run_time=1)
        self.wait(1.6)
        self.play(rings.animate.set_stroke(opacity=0.5), goal.animate.set_opacity(1), FadeOut(arrow), run_time=0.6)

        # the score on the right
        head = Text('force calls', font_size=26, color=SOFT).move_to([5.95, 3.35, 0])
        self.play(FadeIn(head), run_time=0.3)
        score, line_y = {}, dict(descent=2.75, BFGS=2.1, BFGSLineSearch=1.45, GPMin=0.8, FIRE=0.15)

        def entry(name):
            swatch = Line([0.95, line_y[name], 0], [1.45, line_y[name], 0], color=COLOR[name], stroke_width=8)
            label = Text(NAME[name], font_size=30).next_to(swatch, RIGHT, buff=0.2)
            return VGroup(swatch, label)

        def walk(name, run_time, points=False):
            """Draw the way of one optimiser and count its force calls"""
            w = d['walks'][name]
            path, n = [P(x, y) for x, y, _ in w['path']], len(w['calls'])
            done = ValueTracker(0.0)

            def trail():
                s = done.get_value()
                i = int(s)
                pts = path[:i + 1] + ([path[i] + (s - i) * (path[i + 1] - path[i])] if i + 1 < len(path) else [])
                c = VMobject(color=COLOR[name], stroke_width=5)
                return VGroup(c.set_points_as_corners(pts if len(pts) > 1 else [pts[0], pts[0]]), Dot(pts[-1], radius=0.11, color=COLOR[name]))
            live = always_redraw(trail)
            count = always_redraw(lambda: Text(str(w['path'][min(int(done.get_value()), len(path) - 1)][2] + 1), font_size=32, weight='BOLD').move_to([6.2, line_y[name], 0]))
            score[name] = entry(name)
            self.play(FadeIn(score[name]), run_time=0.3)
            self.add(live, count)
            self.play(done.animate.set_value(len(path) - 1), run_time=run_time, rate_func=linear)
            self.remove(live, count)
            still = trail()
            number = Text(str(n), font_size=32, weight='BOLD').move_to([6.2, line_y[name], 0])
            self.add(still, number)
            score[name].add(number)
            return still

        t = say(self, 'Steepest descent takes a short step along the force, again and again. It never learns', t, 0)
        old = walk('descent', 4.5)
        self.wait(0.8)

        def dim(way):
            return [way[0].animate.set_stroke(opacity=0.35), way[1].animate.set_fill(opacity=0.35)]

        # BFGS with its picture of the curvature
        t = say(self, 'BFGS starts just as careful. The circle is its idea of the bowl: very narrow', t, 0)
        self.play(*dim(old), run_time=0.4)
        w = d['walks']['BFGS']
        path = [P(x, y) for x, y, _ in w['path']]

        def bowl(i, tone, H=None, dash=False):
            """The line on which this curvature lifts the energy by 0.09 eV, around point i of the path"""
            lam, vec = np.linalg.eigh(np.array(H if H is not None else w['H'][i]))
            r = np.sqrt(2 * 0.09 / np.abs(lam)) * unit
            c = ParametricFunction(lambda s: path[i] + r[0] * np.cos(s) * np.array([*vec[:, 0], 0]) + r[1] * np.sin(s) * np.array([*vec[:, 1], 0]), t_range=[0, TAU, 0.05], color=tone, stroke_width=5)
            return DashedVMobject(c, num_dashes=36) if dash else c
        score['BFGS'] = entry('BFGS')
        runner, ring = Dot(path[0], radius=0.075, color=COLOR['BFGS']), bowl(0, COLOR['BFGS'], [[70, 0], [0, 70]])
        number = Text('1', font_size=32, weight='BOLD').move_to([6.2, line_y['BFGS'], 0])
        self.play(FadeIn(score['BFGS'], number, runner), Create(ring), run_time=0.8)
        self.wait(1.2)
        rule = VGroup(MathTex(r'\mathbf H\;', r'\mathbf s', r'\;=\;', r'\mathbf y', font_size=64)).move_to([3.7, -0.35, 0])
        rule[0][1].set_color(YELLOW_)
        rule[0][3].set_color(HOT)
        small = VGroup(Text('H   curvature', font_size=25, color=SOFT), Text('s   the step', font_size=25, color=YELLOW_), Text('y   how much the slope changed', font_size=25, color=HOT)).arrange(DOWN, aligned_edge=LEFT, buff=0.14).next_to(rule, DOWN, buff=0.3)
        trail = VGroup()
        for i in range(1, len(path)):
            if i == 1:
                t = say(self, 'After every step it asks: how far did I go, and how much did the slope change?', t, 0)
                self.play(FadeIn(rule, small), run_time=0.7)
            if i == 4:
                t = say(self, 'The circle stretches along the soft direction, and the steps begin to fit', t, 0)
            seg = Line(path[i - 1], path[i], color=COLOR['BFGS'], stroke_width=5)
            new = Text(str(w['path'][i][2] + 1), font_size=32, weight='BOLD').move_to(number)
            H = w['H'][min(i + 1, len(path) - 1)]
            self.play(Create(seg), runner.animate.move_to(path[i]), Transform(ring, bowl(i, COLOR['BFGS'], H)), FadeOut(number), FadeIn(new), run_time=1.0 if i < 4 else 0.65)
            trail.add(seg)
            number = new
            if i == 1:
                self.wait(1.2)
        s, c = 0.5, np.sqrt(3) / 2
        k1, k2 = 2 * 2 * 2.5**2, 1.2                           # the two real curvatures at the bottom, turned by 30 degrees
        exactly = np.array([[k1 * c * c + k2 * s * s, (k1 - k2) * c * s], [(k1 - k2) * c * s, k1 * s * s + k2 * c * c]])
        truth = bowl(len(path) - 1, INK, exactly, True)
        t = say(self, 'At the bottom its picture agrees with the real bowl, the white dashes', t, 0)
        self.play(Create(truth), run_time=0.9)
        self.wait(1.8)
        score['BFGS'].add(number)
        self.play(FadeOut(truth, ring, rule, small), trail.animate.set_stroke(opacity=0.35), runner.animate.set_fill(opacity=0.35), run_time=0.6)

        t = say(self, 'With a line search it also checks the energy. If a step went too far, it goes back', t, 0)
        old2 = walk('BFGSLineSearch', 3.2)
        self.wait(0.8)
        self.play(*dim(old2), run_time=0.4)

        # GPMin and the map it draws
        t = say(self, 'GPMin draws its own map through all points seen so far (green) and goes to its lowest place', t, 0)
        w = d['walks']['GPMin']
        path = [P(x, y) for x, y, _ in w['path']]
        score['GPMin'] = entry('GPMin')
        runner, number = Dot(path[0], radius=0.11, color=COLOR['GPMin']), Text('1', font_size=32, weight='BOLD').move_to([6.2, line_y['GPMin'], 0])
        self.play(FadeIn(score['GPMin'], number, runner), rings.animate.set_stroke(opacity=0.18), run_time=0.5)
        guess, trail2, low = VGroup(), VGroup(), float(E.min())
        for i in range(1, len(path)):
            table = w['models'][i]
            new = contours(np.array(table), COLOR['GPMin'], 2.4, 0.65, [q + low for q in levels[1:8]]) if table else VGroup()
            count = Text(str(w['path'][i][2] + 1), font_size=32, weight='BOLD').move_to(number)
            self.play(FadeOut(guess), FadeIn(new), run_time=0.45)
            seg = Line(path[i - 1], path[i], color=COLOR['GPMin'], stroke_width=5)
            self.play(Create(seg), runner.animate.move_to(path[i]), FadeOut(number), FadeIn(count), run_time=0.55)
            trail2.add(seg)
            guess, number = new, count
            self.wait(0.25)
        self.wait(0.8)
        score['GPMin'].add(number)
        self.play(FadeOut(guess), rings.animate.set_stroke(opacity=0.5), trail2.animate.set_stroke(opacity=0.35), runner.animate.set_fill(opacity=0.35), run_time=0.6)

        t = say(self, 'FIRE rolls downhill like a ball. When it starts to climb, it stops and begins again', t, 0)
        walk('FIRE', 4)
        self.wait(1)

        # what it costs
        bars = VGroup(*[Rectangle(width=max(4.6 * len(d['walks'][n]['calls']) / 239, 0.05), height=0.13, stroke_width=0, fill_color=COLOR[n], fill_opacity=1).move_to([0.95, line_y[n] - 0.3, 0], aligned_edge=LEFT) for n in line_y])
        t = say(self, 'Every call is a full DFT run. That is why it pays to learn', t, 0)
        self.play(LaggedStart(*[GrowFromEdge(b, LEFT) for b in bars], lag_ratio=0.15), run_time=1.6)
        self.wait(2)
        say(self, 'On another surface another one can win. For a first try take BFGS', t, 2.6)
