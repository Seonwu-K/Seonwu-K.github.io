"""Build theme-aware HTML diagrams and inline them into index.html.

Usage: python3 scripts/diagrams/build.py ICON_DIR

- Architecture diagrams keep the stack-diagram layout (same coordinates as the
  old PNGs) but are drawn with HTML + inline SVG, colored by the site's CSS
  variables, so they follow the dark/light theme.
- Icons are written once to assets/diagram-icons.css as data URIs.
- Each diagram replaces the region between <!-- dg:NAME --> and <!-- /dg:NAME -->
  in index.html (a diagram may appear in several places).
"""
import base64, pathlib, re, sys
from html import escape

ROOT = pathlib.Path(__file__).resolve().parents[2]
ICON_DIR = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
USED = set()


def ic(name):
    USED.add(name)
    return f'<i class="ic ic-{name}"></i>'


CAT = {
    "client": ("사용자", "dns user phone users"),
    "app": ("서비스", "nginx nextjs spring fastapi tunnel cloudflare workers lock"),
    "data": ("데이터", "postgresql sqlite s3 filejson backup archivex inbox upload"),
    "obs": ("관측과 알림", "prometheus loki tempo grafana alloy radar cloudwatch sns discord"),
    "deploy": ("배포", "codebuild codedeploy github vercel ec2"),
    "step": ("처리 단계", "terminal checks compare search scale openai shieldcheck pencil usercheck langchain"),
}
CAT_OF = {i: k for k, (_, icons) in CAT.items() for i in icons.split()}
CATS_USED = []


def node(cx, top, icon, name, role, tile="", hot=False, cat=None):
    cat = cat or CAT_OF.get(icon, "step")
    CATS_USED.append(cat)
    cls = "node hot" if hot else "node"
    return (f'<div class="{cls}" style="left:{cx-80}px;top:{top}px">'
            f'<span class="tile c-{cat} {tile}">{ic(icon)}</span>'
            f'<span class="name"><span>{name}</span></span><span class="role"><span>{role}</span></span></div>')


def group(cls, left, top, w, h, label, icon=None):
    img = ic(icon) if icon else ""
    return (f'<div class="group {cls}" style="left:{left}px;top:{top}px;width:{w}px;height:{h}px">'
            f'<span class="g-label">{img}{label}</span></div>')


def edge(cls, d, arrow=True):
    kind = "e" if cls.split()[0] == "e" else "n"
    m = f' marker-end="url(#dg-ar-{kind})"' if arrow else ''
    return f'<path class="{cls}" d="{d}"{m}/>'


def label(x, y, text, accent=False, anchor="middle"):
    c = "el a" if accent else "el"
    return f'<text class="{c}" x="{x}" y="{y}" text-anchor="{anchor}">{text}</text>'


def stack(name, title, w, h, groups, edges, nodes):
    used = [k for k in CAT if k in CATS_USED]
    CATS_USED.clear()
    legend = ('<div class="dg-legend" aria-hidden="true">'
              + "".join(f'<span><i class="sw c-{k}"></i>{CAT[k][0]}</span>' for k in used)
              + '<span><i class="ln e"></i>주요 흐름</span><span><i class="ln n"></i>보조 흐름</span></div>')
    return (f'<div class="dg" data-dg="{name}" style="--w:{w};--h:{h}" role="img" aria-label="{escape(title)}">'
            f'<div class="dg-canvas" style="width:{w}px;height:{h}px">'
            + "".join(groups)
            + f'<svg class="edges" viewBox="0 0 {w} {h}" aria-hidden="true">' + "".join(edges) + '</svg>'
            + "".join(nodes) + '</div></div>' + legend)


D = {}

# 1. Poudy infra --------------------------------------------------------------
D["poudy-infra"] = stack("poudy-infra", "Poudy 인프라", 1460, 940,
      [group("aws", 160, 40, 1120, 860, "AWS 서울 리전", "awscloud"),
       group("aws vpc", 180, 90, 860, 620, "VPC", "vpc"),
       group("aws public", 200, 170, 200, 400, "프론트엔드 EC2"),
       group("aws public", 430, 170, 380, 210, "백엔드 EC2"),
       group("aws public", 430, 400, 380, 210, "데이터허브 EC2"),
       group("aws private", 840, 170, 180, 440, "DB EC2, 사설 서브넷"),
       group("aws", 1060, 170, 180, 440, "배포 파이프라인")],
      [edge("e", "M80 226 V170"), label(90, 200, "DNS", True, "start"),
       edge("e", "M114 260 H264"), label(190, 252, "HTTPS 요청", True),
       edge("n", "M114 430 H240 V262", False),
       edge("n", "M114 600 H240 V262", False), label(150, 592, "데이터 관리", anchor="start"),
       edge("e", "M300 336 V416"), label(310, 380, "화면 렌더링", True, "start"),
       edge("e", "M334 260 H486"), label(410, 252, "/api 요청", True),
       edge("e", "M334 276 H415 V490 H486"), label(424, 466, "데이터허브 요청", True, "start"),
       edge("e", "M554 260 H896"), label(720, 252, "DB 조회 (JDBC)", True),
       edge("e", "M554 490 H686"), label(620, 482, "읽기, 쓰기", True),
       edge("n", "M754 490 H910 V340"), label(830, 482, "카탈로그 반영"),
       edge("n", "M950 340 V756"), label(960, 680, "DB 백업", anchor="start"),
       edge("n", "M520 566 V790 H894"), label(700, 782, "릴리스, 백업"),
       edge("n", "M1346 260 H1184"), label(1300, 252, "브랜치 푸시"),
       edge("n", "M1150 336 V416"),
       edge("n", "M1380 336 V416"), label(1390, 380, "PR", anchor="start"),
       edge("n dash", "M1116 450 H1050 V150 H300 V226"), label(800, 142, "배포 (기동 전 DB 확인, 기동 후 헬스 체크)"),
       edge("n dash", "M520 150 V226")],
      [node(80, 60, "dns", "Cloudflare DNS", "poudy.site 도메인"),
       node(80, 230, "user", "웹 사용자", "브라우저"),
       node(80, 400, "phone", "모바일 앱", "Android"),
       node(80, 570, "users", "데이터 담당 팀원", "관리 화면 사용"),
       node(300, 230, "nginx", "Nginx", "요청 분기", hot=True),
       node(300, 420, "nextjs", "Next.js", "화면 서버"),
       node(520, 230, "spring", "Spring Boot", "서비스 API", hot=True),
       node(520, 460, "fastapi", "데이터허브 API", "FastAPI"),
       node(720, 460, "sqlite", "SQLite", "중앙 카탈로그"),
       node(930, 230, "postgresql", "PostgreSQL 18.6", "운영, 스테이징 분리", hot=True),
       node(930, 760, "s3", "Amazon S3", "DB 백업, 로그, 릴리스", "bare"),
       node(1150, 230, "codebuild", "AWS CodeBuild", "빌드", "bare"),
       node(1150, 420, "codedeploy", "AWS CodeDeploy", "배포", "bare"),
       node(1380, 230, "github", "GitHub", "배포 브랜치"),
       node(1380, 420, "vercel", "Vercel", "PR 미리보기")])

# 2. Monitoring ---------------------------------------------------------------
D["poudy-monitoring"] = stack("poudy-monitoring", "Poudy 관측과 알림", 1400, 860,
      [group("gb", 30, 60, 620, 210, "서비스 서버 (운영, 스테이징)"),
       group("ga", 700, 60, 560, 590, "모니터링 서버 (Docker Compose)", "grafana")],
      [edge("n", "M120 226 V330 H307"),
       edge("n", "M570 226 V330 H383"),
       edge("n", "M270 226 V270 H330 V296"),
       edge("n", "M420 226 V270 H360 V296"),
       edge("e", "M345 406 V476"), label(355, 446, "지표, 로그, 트레이스", True, "start"),
       edge("e", "M379 510 H756"), label(560, 502, "인증된 터널로 전송", True),
       edge("e", "M824 510 H926"),
       edge("e", "M860 510 V330 H926", False),
       edge("e", "M860 330 V150 H926"),
       edge("e", "M876 330 H926"),
       edge("e", "M994 150 H1060 V330 H1096"),
       edge("e", "M994 330 H1096"),
       edge("e", "M994 510 H1060 V330", False),
       edge("n", "M994 750 H1080 V530 H1096"), label(1040, 740, "배포 상태"),
       edge("n", "M1130 716 V590"), label(1140, 660, "실패 지표", anchor="start"),
       edge("n", "M1164 750 H1266"), label(1215, 742, "경보"),
       edge("e", "M1164 330 H1266"), label(1215, 322, "경보", True),
       edge("e", "M1164 510 H1300 V410"), label(1230, 502, "하트비트", True),
       edge("e", "M1300 296 V226"), label(1310, 266, "알림", True, "start")],
      [node(120, 120, "nextjs", "Next.js", "프론트엔드"),
       node(270, 120, "spring", "Spring Boot", "백엔드", hot=True),
       node(420, 120, "fastapi", "데이터허브 API", "데이터 관리"),
       node(570, 120, "postgresql", "PostgreSQL", "DB"),
       node(345, 300, "alloy", "Grafana Alloy", "서버마다 수집", hot=True),
       node(345, 480, "tunnel", "Cloudflare 터널", "외부 공개 없이 전송"),
       node(790, 480, "cloudflare", "cloudflared", "터널 받는 쪽"),
       node(960, 120, "prometheus", "Prometheus", "지표"),
       node(960, 300, "loki", "Loki", "로그, S3 보관"),
       node(960, 480, "tempo", "Tempo", "스테이징 트레이스"),
       node(1130, 300, "grafana", "Grafana", "대시보드, 경보", hot=True),
       node(1130, 480, "radar", "배포 상태 수집기", "Deploy Collector"),
       node(1300, 300, "workers", "Cloudflare Workers", "알림 전송", hot=True),
       node(1300, 120, "discord", "Discord", "팀 채널", hot=True),
       node(960, 720, "codedeploy", "AWS CodeDeploy", "배포", "bare"),
       node(1130, 720, "cloudwatch", "Amazon CloudWatch", "빌드, 파이프라인", "bare"),
       node(1300, 720, "sns", "Amazon SNS", "경보 메일", "bare")])

# 3. Data Hub -------------------------------------------------------------------
D["datahub"] = stack("datahub", "데이터허브 구성", 1540, 680,
      [group("ga", 330, 50, 900, 410, "데이터허브 서버 (FastAPI)", "fastapi")],
      [edge("e", "M114 150 H216"), label(165, 142, "HTTPS", True),
       edge("e", "M284 150 H386"), label(345, 142, "전달", True),
       edge("e", "M454 150 H556"),
       edge("e", "M420 226 V296"),
       edge("e", "M454 330 H556"),
       edge("e", "M624 330 H726"),
       edge("e", "M794 330 H1066"), label(930, 322, "커밋 (원본, 검토 결과)", True),
       edge("n", "M794 150 H896"), label(845, 142, "묶음"),
       edge("n", "M964 150 H1316"), label(1140, 142, "릴리스 보관"),
       edge("n", "M1134 330 H1350 V226"), label(1240, 322, "온라인 백업"),
       edge("e", "M760 116 V80 H1480 V116"), label(1120, 72, "리허설 → 반영", True),
       edge("n dash", "M412 406 V516"), label(400, 466, "고정 입력", anchor="end"),
       edge("n dash", "M428 516 V406"), label(440, 466, "결과, 산출물", anchor="start")],
      [node(80, 120, "users", "데이터 담당 팀원", "관리 화면 사용"),
       node(250, 120, "nginx", "Nginx", "datahub.poudy.site"),
       node(420, 120, "lock", "인증", "세션, 토큰 확인"),
       node(590, 120, "inbox", "등록 접수", "제품, 이미지"),
       node(760, 120, "filejson", "릴리스 묶음", "태그, 제품 변경"),
       node(930, 120, "upload", "저장소 업로드", "EC2 IAM 역할"),
       node(420, 300, "terminal", "태그 작업 입출력", "입력 고정, 결과 수신"),
       node(590, 300, "checks", "반영 전 검사", "백업 후 복제본 검증", hot=True),
       node(760, 300, "compare", "유사도 재계산", "제품 비교용"),
       node(1100, 300, "sqlite", "중앙 SQLite", "카탈로그, 실행 기록", hot=True),
       node(1350, 120, "s3", "Amazon S3", "실행, 릴리스 보관", "bare"),
       node(1480, 120, "postgresql", "서비스 DB", "스테이징, 운영"),
       node(420, 520, "langchain", "운영자 PC 워커", "LangGraph, 태그 워커 그림")])

# 4. Data Hub tag worker -------------------------------------------------------------
D["datahub-langgraph"] = stack("datahub-langgraph", "데이터허브 태그 워커 (LangGraph)", 1300, 660,
      [group("gb", 30, 40, 1240, 580, "운영자 PC"),
       group("ga", 220, 70, 1030, 520, "LangGraph", "langchain")],
      [edge("e", "M154 150 H286"),
       edge("e", "M354 150 H456"),
       edge("e", "M524 150 H626"),
       edge("e", "M694 150 H796"), label(745, 142, "근거 있음", True),
       edge("e", "M864 150 H966"),
       edge("n", "M660 116 V92 H490 V116"), label(575, 86, "근거 부족하면 다시 조사 (최대 2회)"),
       edge("n", "M1034 140 H1136"), label(1085, 132, "수정"),
       edge("n", "M1136 162 H1034"),
       edge("e", "M1000 226 V326"), label(1010, 280, "통과", True, "start"),
       edge("e", "M966 360 H864"), label(915, 352, "사람 검토", True),
       edge("e", "M796 360 H694"), label(745, 352, "승인", True),
       edge("n", "M1000 440 V470 H660 V440"), label(830, 462, "자동 후보"),
       edge("e", "M626 360 H154"), label(390, 352, "결과 파일", True),
       edge("e", "M120 326 V226"), label(130, 280, "전달", True, "start"),
       edge("n dash", "M320 226 V510 H200", False), label(330, 440, "ID 불일치", anchor="start"),
       edge("n dash", "M1034 380 H1170", False),
       edge("n dash", "M1170 226 V550 H200 V510 H154"), label(720, 542, "규칙 차단, 수정 한도 초과, 조사 실패 시 보류")],
      [node(120, 120, "terminal", "작업 배분", "최대 100건, 동시 8"),
       node(320, 120, "checks", "성분 확인", "성분 ID 대조"),
       node(490, 120, "search", "근거 조사", "KCIA, Europe PMC"),
       node(660, 120, "scale", "근거 판정", "충분한지 확인", hot=True),
       node(830, 120, "terminal", "설명 초안", "Codex, Claude Code"),
       node(1000, 120, "shieldcheck", "주장 검증", "근거와 대조", hot=True),
       node(1170, 120, "pencil", "수정", "최대 2회"),
       node(1000, 330, "lock", "코드 규칙 검사", "반영 조건", hot=True, cat="step"),
       node(830, 330, "usercheck", "사람 검토", "승인 대기"),
       node(660, 330, "filejson", "결과 확정", "태그 후보"),
       node(120, 330, "filejson", "실행 기록", "결과, 체크포인트"),
       node(120, 480, "archivex", "보류 큐", "사유와 함께 보관")])

# 5. Layer Archive backup ---------------------------------------------------------
D["backup-restore"] = stack("backup-restore", "Layer Archive 백업과 복구", 900, 440,
      [group("ga", 180, 60, 520, 210, "EC2 (Docker)", "docker")],
      [edge("e", "M134 150 H236"), label(208, 142, "API 요청", True),
       edge("e", "M304 150 H406"), label(355, 142, "DB 조회", True),
       edge("n", "M474 150 H576"), label(525, 142, "변경 로그(WAL)"),
       edge("n", "M644 150 H746"), label(670, 142, "업로드"),
       edge("n dash", "M780 226 V294"), label(790, 264, "시점 복원", anchor="start")],
      [node(100, 120, "nextjs", "Next.js", "Vercel 배포"),
       node(270, 120, "spring", "Spring Boot", "API 서버"),
       node(440, 120, "postgresql", "PostgreSQL 16", "서비스 DB", hot=True),
       node(610, 120, "backup", "pgBackRest", "전체, 증분 백업", hot=True),
       node(780, 120, "s3", "Amazon S3", "백업 저장소", "bare"),
       node(780, 300, "ec2", "새 EC2", "복구 리허설", "bare")])


# 6. Gallery list queries (before/after) ------------------------------------------
def qrow(n, text, cls=""):
    return f'<li class="{cls}"><span class="qn">{n}</span><span class="qt">{text}</span></li>'


D["gallery-list-queries"] = (
    '<div class="dgx cmp" data-dg="gallery-list-queries" role="img" aria-label="게시글 목록 조회 쿼리 수 비교: 변경 전 53회, 변경 후 4회">'
    '<section class="cmp-col bad"><h5>변경 전 <b>쿼리 53회</b></h5>'
    '<div class="chain"><span class="box">게시글 엔티티</span><span class="arr">→</span><span class="box hl">이미지 목록 포함 DTO</span></div>'
    '<p class="sub">실행된 SQL</p><ol class="q">'
    + qrow(1, "게시글 50건") + qrow(2, "이미지 (게시글 1)", "hl") + qrow(3, "이미지 (게시글 2)", "hl")
    + '<li class="gap">⋮ 게시글마다 이미지 조회 반복 (× 50)</li>'
    + qrow(51, "이미지 (게시글 50)", "hl") + qrow(52, "좋아요 수 IN (…)") + qrow(53, "태그 IN (…)")
    + '</ol></section>'
    '<section class="cmp-col good"><h5>변경 후 <b>쿼리 4회</b></h5>'
    '<div class="chain"><span class="box">게시글</span><span class="arr">→</span><span class="box hl">목록 전용 DTO (이미지 목록 제외)</span></div>'
    '<p class="sub">실행된 SQL</p><ol class="q">'
    + qrow(1, "게시글 + 작성자 + 카테고리 (fetch join)", "hl") + qrow(2, "전체 개수")
    + qrow(3, "좋아요 수 IN (…)") + qrow(4, "태그 IN (…)")
    + '<li class="none">이미지 조회 없음</li></ol></section></div>')


# 7. Concurrent likes (sequence + retry) ------------------------------------------
def seq(title, cls, msgs, result):
    lanes = {"A": 70, "B": 230, "DB": 390}
    h = 70 + len(msgs) * 40 + 70
    out = [f'<svg class="seq" viewBox="0 0 460 {h}" aria-hidden="true">']
    for k, x in lanes.items():
        out.append(f'<line class="life" x1="{x}" y1="44" x2="{x}" y2="{h-50}"/>')
        out.append(f'<rect class="actor" x="{x-56}" y="8" width="112" height="34" rx="8"/>'
                   f'<text class="at" x="{x}" y="30" text-anchor="middle">{"요청 " + k if k != "DB" else "DB"}</text>')
    y = 78
    for frm, to, text, kind in msgs:
        if kind == "skip":
            y += 40
            continue
        if kind == "note":
            x = lanes[frm]
            out.append(f'<rect class="note" x="{x-46}" y="{y-16}" width="92" height="26" rx="6"/>'
                       f'<text class="nt" x="{x}" y="{y+2}" text-anchor="middle">{text}</text>')
        else:
            x1, x2 = lanes[frm], lanes[to]
            dash = ' dash' if kind == "ret" else ''
            out.append(f'<path class="msg{dash}" d="M{x1} {y} H{x2 + (-6 if x2 > x1 else 6)}" marker-end="url(#dg-ar-m)"/>'
                       f'<text class="mt" x="{(x1+x2)/2}" y="{y-7}" text-anchor="middle">{text}</text>')
        y += 40
    out.append(f'<rect class="res" x="20" y="{h-44}" width="420" height="32" rx="8"/>'
               f'<text class="rt" x="230" y="{h-23}" text-anchor="middle">{result}</text></svg>')
    return f'<section class="seq-col {cls}"><h5>{title}</h5>{"".join(out)}</section>'


D["concurrent-likes"] = (
    '<div class="dgx likes" data-dg="concurrent-likes" role="img" aria-label="동시 좋아요 요청 처리 비교와 재시도 결과">'
    '<div class="seq-pair">'
    + seq("변경 전 <b>잠금 없는 토글 API</b>", "bad", [
        ("A", "DB", "좋아요 있나?", "req"), ("B", "DB", "좋아요 있나?", "req"),
        ("DB", "A", "없음", "ret"), ("DB", "B", "없음", "ret"),
        ("A", "DB", "INSERT", "req"), ("B", "DB", "INSERT", "req"),
        ("DB", "A", "성공", "ret"), ("DB", "B", "중복 키 오류", "ret")], "요청 B 실패")
    + seq("변경 후 <b>비관적 락과 상태 지정 API</b>", "good", [
        ("A", "DB", "SELECT user FOR UPDATE", "req"), ("B", "DB", "SELECT user FOR UPDATE", "req"),
        ("B", None, "잠금 대기", "note"), ("A", "DB", "저장 후 커밋", "req"),
        ("DB", "B", "A 커밋 후 잠금 획득", "ret"), ("B", "DB", "liked=true", "req"),
        ("DB", "B", "이미 좋아요, 변경 없음", "ret"), ("B", None, "", "skip")], "좋아요 1개, 오류 없음")
    + '</div>'
    '<section class="retry"><h5>같은 요청을 다시 보냈을 때</h5>'
    '<div class="rt-grid"><span></span><span class="th">첫 요청</span><span class="th">재시도</span>'
    '<span class="api">토글 API</span><span class="cell">꺼짐 → 켜짐</span><span class="cell bad">켜짐 → 꺼짐</span>'
    '<span class="api">상태 지정 API<br><code>liked: true</code></span><span class="cell">꺼짐 → 켜짐</span><span class="cell good">켜짐 → 켜짐</span>'
    '</div></section></div>')


def mime(p):
    return {"svg": "image/svg+xml", "png": "image/png", "webp": "image/webp"}[p.suffix[1:]]


def write_icons():
    lines = ["/* generated by scripts/diagrams/build.py: diagram icons as data URIs */"]
    for name in sorted(USED):
        for variant, sel in (("", f".ic-{name}"), ("_dark", f'[data-theme="dark"] .g-label .ic-{name}')):
            f = next((ICON_DIR / f"{name}{variant}.{ext}" for ext in ("svg", "png", "webp")
                      if (ICON_DIR / f"{name}{variant}.{ext}").exists()), None)
            if f is None:
                if not variant:
                    raise SystemExit(f"missing icon: {name}")
                continue
            data = base64.b64encode(f.read_bytes()).decode()
            lines.append(f'{sel}{{background-image:url("data:{mime(f)};base64,{data}")}}')
    (ROOT / "assets/diagram-icons.css").write_text("\n".join(lines) + "\n")


def inline():
    p = ROOT / "index.html"
    s = p.read_text(encoding="utf-8")
    for name, html in D.items():
        s, n = re.subn(rf"(<!-- dg:{name} -->).*?(<!-- /dg:{name} -->)",
                       lambda m: m.group(1) + html + m.group(2), s, flags=re.S)
        print(f"{name}: {n} place(s)")
    p.write_text(s, encoding="utf-8")


if __name__ == "__main__":
    if ICON_DIR is None:
        print("no icon dir: diagram-icons.css left as is")
    else:
        write_icons()
    inline()
