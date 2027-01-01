"""Check a running production build with NEXT_PUBLIC_APP_URL=https://aitalk.im."""
import json
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from urllib.parse import urlsplit

import requests

origin = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:3197'
canonical = 'https://aitalk.im'


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.tags = {}
        self.text = []
        self.schemas = []
        self.h1 = []
        self.in_h1 = False
        self.in_script = False
        self.schema = False
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        if tag == 'h1':
            self.in_h1 = True
        attributes = dict(attrs)
        self.tags.setdefault(tag, []).append(attributes)
        if tag == 'script':
            self.in_script = True
            self.schema = attributes.get('type') == 'application/ld+json'

    def handle_data(self, text):
        if self.schema:
            self.schemas.append(json.loads(text))
        elif not self.in_script:
            self.text.append(text)
            if self.in_h1:
                self.h1.append(text)

    def handle_endtag(self, tag):
        if tag == 'h1':
            self.in_h1 = False
        if tag == 'script':
            self.in_script = False
            self.schema = False


def fetch(path, status=200):
    response = requests.get(origin + path, allow_redirects=False, timeout=25)
    assert response.status_code == status, (path, response.status_code)
    return response


def check():
    robots = fetch('/robots.txt').text
    assert canonical + '/sitemap.xml' in robots
    assert 'Disallow: /api/' in robots
    for prefix in ['', '/zh']:
        for section in ['/admin', '/activity', '/settings']:
            assert 'Disallow: ' + prefix + section not in robots
        for slug in ['/admin/settings/general', '/settings/payments', '/admin/payments', '/activity', '/sign-in']:
            path = prefix + slug
            response = requests.get(origin + path, allow_redirects=False, timeout=25)
            assert response.status_code in ([404, 200] if slug == '/sign-in' else [404, 307]), path
            assert response.headers.get('X-Robots-Tag') == 'noindex', path
            assert 'no-store' in response.headers.get('Cache-Control', ''), path
            if response.status_code == 307:
                assert urlsplit(response.headers['location']).path == prefix + '/sign-in'
        print('OK', prefix or '/', 'private page exclusions')
    sitemap = ET.fromstring(fetch('/sitemap.xml').content)
    urls = {node.findtext('{*}loc'): node for node in sitemap}
    lessons = ['/ai-english-tutor', '/toefl-speaking-practice', '/ielts-speaking-practice']
    guides = ['/free', '/ai-speaking-partner', *lessons]
    pages = ['', *guides, '/pricing', '/about']
    hubs = ['/tools', '/compare']
    details = []
    for hub, size in zip(hubs, [8, 15]):
        group = sorted(urlsplit(url).path for url in urls if url.startswith(canonical + hub + '/'))
        assert len(group) == size and all(path.count('/') == 2 for path in group), group
        details.extend(group)
    common = pages + hubs
    pages = common + details
    assert len(urls) == len(sitemap) == 2 * len(pages)
    for prefix in ['', '/zh']:
        lang = 'zh' if prefix else 'en'
        for slug in pages:
            path = prefix + slug or '/'
            url = canonical + path
            en = canonical + (slug or '/')
            languages = {'en': en, 'zh': canonical + '/zh' + slug, 'x-default': en}
            assert {a.get('hreflang'): a.get('href') for a in urls[url].findall('{*}link')} == languages, path
            response = fetch(path)
            assert 'noindex' not in response.headers.get('X-Robots-Tag', ''), path
            page = Page(response.text)
            tags = page.tags
            assert tags['html'][0]['lang'] == lang, path
            assert len(tags['h1']) == len(tags['title']) == 1, path
            meta = {m.get('name'): m.get('content') for m in tags['meta']}
            assert meta['description'] and 'noindex' not in meta['robots'], path
            assert [a['href'] for a in tags['link'] if a.get('rel') == 'canonical'] == [url], path
            assert {a['hreflang']: a['href'] for a in tags['link'] if 'hreflang' in a} == languages, path
            links = {a.get('href') for a in tags['a']}
            assert all((prefix + p or '/') in links for p in common), (path, links)
            pvuv = [s for s in tags['script'] if s.get('src') == 'https://www.pvuv.ai/f.js']
            assert len(pvuv) == 1 and pvuv[0]['data-site'] == 'oY5J3rHR', path
            assert pvuv[0]['data-cookieless'] == 'always' and 'defer' in pvuv[0], path
            if slug in ['/ai-speaking-partner', '/ai-english-tutor', '/tools/english-speaking-test']:
                assert any(a.get('href') == '#try' and a.get('data-pvuv-event') == 'trial_cta' for a in tags['a']), path
                assert any(t.get('data-pvuv-event') == 'guest_start' for t in tags['button'] + tags.get('input', [])), path
                assert ('See results' if not prefix else '查看练习结果') not in page.text, path
                if slug != '/ai-speaking-partner':
                    assert any('data-next' in b and 'disabled' in b for b in tags['button']), path
                    assert sum(i.get('type') == 'checkbox' for i in tags['input']) >= 3, path
                if slug != '/tools/english-speaking-test':
                    assert prefix + '/tools/english-speaking-test' in links, path
            if slug in ['/about', '/pricing']:
                crumbs, = [s for s in page.schemas if s.get('@type') == 'BreadcrumbList']
                assert [c['item'] for c in crumbs['itemListElement']] == [canonical + (prefix or '/'), url], path
                assert any(a.get('aria-current') == 'page' for a in tags['span']), path
            if slug in ['', '/free']:
                assert len(tags['textarea']) == 1, path
                for tool in ['english-pronunciation-test', 'speaking-time-calculator']:
                    assert prefix + '/tools/' + tool in links, path
            related = {'english-vocabulary-test': 'duolingo', 'english-grammar-test': 'babbel',
                       'english-shadowing-practice': 'hellotalk', 'english-speaking-test': 'cambly'}
            for tool, brand in related.items():
                if slug in ['/tools/' + tool, '/compare/best-ai-english-speaking-apps']:
                    assert prefix + '/compare/' + brand + '-alternative' in links, path
            if slug in hubs or slug in details:
                schemas = {entry.get('@type'): entry for entry in page.schemas}
                crumbs = schemas['BreadcrumbList']['itemListElement']
                expected = [canonical + (prefix or '/')]
                if slug in details:
                    expected.append(url.rsplit('/', 1)[0])
                    assert any(t.get('id') == 'try' for t in tags['section']), path
                    assert sum('data-lab' in t for t in tags['div']) == 1, path
                    assert len(tags['textarea']) == 1, path
                    assert prefix + '/login?redirect=/practice' in links, path
                    if slug.startswith('/compare/'):
                        assert any(t.get('data-lab') == 'dialogue' for t in tags['div']), path
                        assert ('录下回答' if prefix else 'Record reply') in page.text, path
                else:
                    assert all(prefix + d in links for d in details if d.startswith(slug + '/')), path
                assert [c['item'] for c in crumbs] == expected + [url], path
                assert len(schemas['FAQPage']['mainEntity']) >= 3, path
                for item in schemas['FAQPage']['mainEntity']:
                    assert item['name'] in page.text and item['acceptedAnswer']['text'] in page.text, path
            if not slug or slug in guides:
                assert any(t.get('id') == 'try' for t in tags['section']), path
                assert ('录下回答' if prefix else 'Record reply') in page.text, path
                if slug == '/toefl-speaking-practice':
                    assert ('听原句' if prefix else 'Sentence') in page.text, path
                elif slug == '/ielts-speaking-practice':
                    assert ('听问题' if prefix else 'Question') in page.text, path
                    assert ('听示范' if prefix else 'Sample') in page.text, path
                else:
                    assert ('听问题' if prefix else 'Listen') in page.text, path
                assert sum(b.get('aria-pressed') == 'false' for b in tags['button']) >= 2
                schemas = {entry.get('@type'): entry for entry in page.schemas}
                faq = schemas['FAQPage']
                assert len(faq['mainEntity']) >= 3
                for item in faq['mainEntity']:
                    assert item['name'] in page.text and item['acceptedAnswer']['text'] in page.text
            if not slug:
                assert any(text.startswith('AITalk | ') for text in page.text), path
                types = {entry['@type'] for entry in page.schemas[0]['@graph']}
                assert {'WebSite', 'Organization', 'SoftwareApplication', 'WebPage'} <= types
                assert 'AITalk' in ''.join(page.h1), path
                assert any(b.get('data-pvuv-event') == 'guest_start' for b in tags['button']), path
                if not prefix:
                    assert 'English speaking practice with AI' in ''.join(page.h1), path
            if slug == '/ai-speaking-partner':
                topics = ['周末', '工作', '旅行'] if prefix else ['Weekend', 'Work', 'Travel']
                assert all(topic in page.text for topic in topics), path
                assert prefix + '/login?redirect=/practice' in links, path
            if slug in lessons or slug == '/ai-speaking-partner':
                assert len(tags['textarea']) == 1, path
                if not prefix:
                    keyword = slug[1:].replace('-', ' ')
                    assert any(keyword in text.lower() for text in page.text), path
            if slug in lessons:
                assert len(tags['article']) == 3, path
                assert ('只计时' if prefix else 'Timer only') in page.text, path
                assert any(tag.get('role') == 'timer' for tag in tags['span']), path
            if slug in guides:
                crumbs = schemas['BreadcrumbList']['itemListElement']
                assert [c['item'] for c in crumbs] == [canonical + (prefix or '/'), url]
                assert 'undefined' not in ' '.join(page.text)
                if slug == '/free':
                    assert len(tags['article']) == 3
            print('OK', path)
        redirect = fetch(prefix + '/lessons', 307)
        assert urlsplit(redirect.headers['location']).path == prefix + '/login'
        assert redirect.headers['X-Robots-Tag'] == 'noindex'
        login = Page(fetch(prefix + '/login').text)
        assert any(m.get('name') == 'robots' and 'noindex' in m['content'] for m in login.tags['meta'])
        print('OK', prefix + '/lessons', '→', prefix + '/login')


if __name__ == '__main__':
    check()
