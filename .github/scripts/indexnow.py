"""누리집에서 새로 생기거나 바뀌거나 없어진 화면 주소를 IndexNow로 알린다.

한 번 보내면 빙, 네이버, 얀덱스 등이 함께 받는다(구글은 받지 않는다).
KEY는 비밀이 아니다. 누리집 주인임을 보이는 공개 글자이고, 누리집에 같은 이름의 .txt 파일로 올라가 있다.
지킬 것(indexnow.org 안내): 정말 바뀐 주소만 보내고, 같은 주소를 하루에 여러 번 보내지 않는다.
"""
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

HOST = "knk6212-win.github.io"
KEY = "033bfa4c665f177c0fc5849f8ac91ff6"
API = "https://api.indexnow.org/indexnow"
ROOT = f"https://{HOST}/"


def git(*args):
    r = subprocess.run(["git", *args], capture_output=True)
    return r.stdout.decode("utf-8", "replace") if r.returncode == 0 else None


def listed(sitemap):
    return re.findall(r"<loc>(.*?)</loc>", sitemap or "")


def file_of(url):  # https://…/forklift/ -> forklift/index.html
    return url[len(ROOT):] + "index.html"


def plain(text):  # 모양 파일의 번호(?v=…)만 달라진 것은 바뀐 것으로 치지 않는다
    return re.sub(r"\?v=[0-9a-f]+", "", text or "")


def targets():
    """알릴 주소. 처음이거나 all이면 모두, 아니면 이번에 바뀐 것만"""
    now = listed(Path("sitemap.xml").read_text(encoding="utf-8"))
    before = os.environ.get("BEFORE", "")
    if os.environ.get("ALL") == "true" or git("cat-file", "-e", f"{before}:{KEY}.txt") is None:
        return now, "모든 화면"
    names = set((git("diff", "--name-only", before, "HEAD", "--", "*.html") or "").split())
    changed = [u for u in now if file_of(u) in names
               and plain(git("show", f"{before}:{file_of(u)}")) != plain(Path(file_of(u)).read_text(encoding="utf-8"))]
    gone = [u for u in listed(git("show", f"{before}:sitemap.xml")) if u not in now]
    return changed + gone, f"바뀐 화면 {len(changed)}개, 없어진 화면 {len(gone)}개"


def fetch(url):
    req = urllib.request.Request(f"{url}?t={time.time_ns()}", headers={"User-Agent": "jagyeok-site-check", "Cache-Control": "no-cache"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def wait_live(urls, minutes=15):
    """새 화면이 누리집에 실제로 뜬 뒤에 알린다"""
    here = [u for u in urls if Path(file_of(u)).exists()]
    look = [(ROOT + KEY + ".txt", KEY.encode())] + [(u, Path(file_of(u)).read_bytes()) for u in here[:1] + here[-1:]]
    end = time.time() + minutes * 60
    while look:
        try:
            if fetch(look[0][0]) == look[0][1]:
                look.pop(0)
                continue
        except (urllib.error.URLError, TimeoutError) as e:
            print("아직:", look[0][0], e)
        if time.time() > end:
            return False
        time.sleep(15)
    return True


def send(urls):
    body = json.dumps({"host": HOST, "key": KEY, "keyLocation": f"{ROOT}{KEY}.txt", "urlList": urls}).encode()
    for n in range(3):
        req = urllib.request.Request(API, data=body, headers={"Content-Type": "application/json; charset=utf-8"}, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.status
        except urllib.error.HTTPError as e:
            print("응답", e.code, e.read()[:300].decode("utf-8", "replace"))
            if e.code < 500:  # 형식, 키, 너무 잦음 문제는 되풀이해도 풀리지 않는다
                return e.code
        except (urllib.error.URLError, TimeoutError) as e:
            print("연결 안 됨", e)
        time.sleep(60)
    return 0


def main():
    urls, what = targets()
    if not urls:
        say = "알릴 화면이 없음"
        code = 200
    elif os.environ.get("DRY") == "1":
        say, code = f"시험: {what}, 주소 {len(urls)}개", 200
        print("\n".join(urls[:5]))
    elif not wait_live(urls):
        say, code = "15분이 지나도 새 화면이 누리집에 뜨지 않아 알리지 않음", 0
    else:
        code = send(urls)
        say = f"{what}, 주소 {len(urls)}개를 보냄. 응답 {code}"
    print(say)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(say + "\n")
    return 0 if code in (200, 202) else 1


if __name__ == "__main__":
    sys.exit(main())
