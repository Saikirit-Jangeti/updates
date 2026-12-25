from datetime import datetime, timezone
import httpx

LEETCODE_GRAPHQL_URL = "https://leetcode.com/graphql"
GITHUB_API_URL = "https://api.github.com/users"
CODEFORCES_API_URL = "https://codeforces.com/api/user.info"


def build_default_profile_url(platform: str, handle: str) -> str:
    h = handle.strip().lstrip("@")
    if not h:
        return ""
    if h.startswith("http://") or h.startswith("https://"):
        return h
    mapping = {
        "leetcode": f"https://leetcode.com/u/{h}/",
        "linkedin": f"https://www.linkedin.com/in/{h}/",
        "github": f"https://github.com/{h}",
        "codeforces": f"https://codeforces.com/profile/{h}",
        "hackerrank": f"https://www.hackerrank.com/profile/{h}",
        "gfg": f"https://www.geeksforgeeks.org/user/{h}/",
        "x": f"https://x.com/{h}",
    }
    return mapping.get(platform, "")


async def sync_leetcode(handle: str) -> dict:
    clean_handle = handle.strip().rstrip("/").split("/")[-1]
    query = """
    query getUserProfile($username: String!) {
      matchedUser(username: $username) {
        username
        profile {
          realName
          ranking
          userAvatar
          aboutMe
        }
        submissionCalendar
        tagProblemCounts {
          advanced { tagName problemsSolved }
          intermediate { tagName problemsSolved }
          fundamental { tagName problemsSolved }
        }
        submitStatsGlobal {
          acSubmissionNum {
            difficulty
            count
          }
        }
      }
    }
    """
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(
            LEETCODE_GRAPHQL_URL,
            json={"query": query, "variables": {"username": clean_handle}},
            headers={"Content-Type": "application/json", "Referer": "https://leetcode.com"},
        )
        resp.raise_for_status()
        payload = resp.json()

    matched = (payload.get("data") or {}).get("matchedUser")
    if not matched:
        return {"synced": False, "error": f"LeetCode user '{clean_handle}' not found."}

    stats = {"all": 0, "easy": 0, "medium": 0, "hard": 0}
    for item in (matched.get("submitStatsGlobal") or {}).get("acSubmissionNum") or []:
        diff = str(item.get("difficulty", "")).lower()
        if diff in stats:
            stats[diff] = int(item.get("count") or 0)

    # Aggregate top topic counts
    topic_map = {}
    tag_counts = matched.get("tagProblemCounts") or {}
    for level in ("fundamental", "intermediate", "advanced"):
        for t in tag_counts.get(level) or []:
            name = t.get("tagName")
            cnt = int(t.get("problemsSolved") or 0)
            if name and cnt > 0:
                topic_map[name] = max(topic_map.get(name, 0), cnt)
    top_topics = [
        {"topic": k, "solved": v}
        for k, v in sorted(topic_map.items(), key=lambda x: x[1], reverse=True)[:8]
    ]

    # Parse recent 14-day submission calendar
    import json as _json
    recent_calendar = []
    raw_cal = matched.get("submissionCalendar")
    if raw_cal:
        try:
            cal_dict = _json.loads(raw_cal) if isinstance(raw_cal, str) else raw_cal
            if isinstance(cal_dict, dict):
                day_counts = {}
                for ts_str, cnt in cal_dict.items():
                    dt = datetime.fromtimestamp(int(ts_str), tz=timezone.utc).date().isoformat()
                    day_counts[dt] = day_counts.get(dt, 0) + int(cnt)
                recent_calendar = [
                    {"date": d, "submissions": day_counts[d]}
                    for d in sorted(day_counts.keys())[-30:]
                ]
        except Exception:
            recent_calendar = []

    profile = matched.get("profile") or {}
    return {
        "synced": True,
        "platform": "leetcode",
        "username": matched.get("username", clean_handle),
        "total_solved": stats["all"],
        "easy_solved": stats["easy"],
        "medium_solved": stats["medium"],
        "hard_solved": stats["hard"],
        "ranking": profile.get("ranking"),
        "real_name": profile.get("realName") or "",
        "top_topics": top_topics,
        "recent_calendar": recent_calendar,
        "synced_at": datetime.now(timezone.utc).isoformat(),
    }


async def sync_github(handle: str) -> dict:
    clean_handle = handle.strip().rstrip("/").split("/")[-1].lstrip("@")
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(
            f"{GITHUB_API_URL}/{clean_handle}",
            headers={"Accept": "application/vnd.github+json", "User-Agent": "DailyTrackerApp"},
        )
        if resp.status_code == 404:
            return {"synced": False, "error": f"GitHub user '{clean_handle}' not found."}
        resp.raise_for_status()
        data = resp.json()

        repos_resp = await client.get(
            f"{GITHUB_API_URL}/{clean_handle}/repos",
            params={"per_page": 30, "sort": "updated"},
            headers={"Accept": "application/vnd.github+json", "User-Agent": "DailyTrackerApp"},
        )
        repos_data = repos_resp.json() if repos_resp.status_code == 200 else []

    lang_counts = {}
    total_stars = 0
    top_repos = []
    if isinstance(repos_data, list):
        for r in repos_data:
            stars = int(r.get("stargazers_count") or 0)
            total_stars += stars
            lang = r.get("language")
            if lang:
                lang_counts[lang] = lang_counts.get(lang, 0) + 1
        top_repos = [
            {
                "name": r.get("name"),
                "stars": int(r.get("stargazers_count") or 0),
                "forks": int(r.get("forks_count") or 0),
                "language": r.get("language") or "Other",
                "url": r.get("html_url") or "",
            }
            for r in sorted(repos_data, key=lambda x: int(x.get("stargazers_count") or 0), reverse=True)[:5]
        ]

    languages = [
        {"language": k, "repos": v}
        for k, v in sorted(lang_counts.items(), key=lambda x: x[1], reverse=True)[:6]
    ]

    return {
        "synced": True,
        "platform": "github",
        "username": data.get("login", clean_handle),
        "name": data.get("name") or "",
        "public_repos": data.get("public_repos", 0),
        "followers": data.get("followers", 0),
        "following": data.get("following", 0),
        "total_stars": total_stars,
        "languages": languages,
        "top_repos": top_repos,
        "bio": data.get("bio") or "",
        "synced_at": datetime.now(timezone.utc).isoformat(),
    }


async def sync_codeforces(handle: str) -> dict:
    clean_handle = handle.strip().rstrip("/").split("/")[-1]
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(CODEFORCES_API_URL, params={"handles": clean_handle})
        resp.raise_for_status()
        data = resp.json()

    if data.get("status") != "OK" or not data.get("result"):
        return {"synced": False, "error": f"Codeforces user '{clean_handle}' not found."}

    user = data["result"][0]
    return {
        "synced": True,
        "platform": "codeforces",
        "username": user.get("handle", clean_handle),
        "rating": user.get("rating"),
        "max_rating": user.get("maxRating"),
        "rank": user.get("rank") or "unrated",
        "max_rank": user.get("maxRank") or "",
        "synced_at": datetime.now(timezone.utc).isoformat(),
    }


async def sync_platform_account(platform: str, handle: str) -> dict:
    if not handle.strip():
        return {"synced": False, "error": "Username or handle is required to sync."}
    try:
        if platform == "leetcode":
            return await sync_leetcode(handle)
        if platform == "github":
            return await sync_github(handle)
        if platform == "codeforces":
            return await sync_codeforces(handle)
        return {
            "synced": True,
            "platform": platform,
            "note": "Profile linked & saved locally (no auto-posting).",
            "synced_at": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as exc:
        return {
            "synced": False,
            "error": f"Could not reach {platform} right now ({type(exc).__name__}). Saved locally.",
        }
