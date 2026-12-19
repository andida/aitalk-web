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
        self.in_script = False
        self.schema = False
        self.feed(html)

    def handle_starttag(self, tag, attrs):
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

    def handle_endtag(self, tag):
        if tag == 'script':
            self.in_script = False
            self.schema = False


def fetch(path, status=200):
    response = requests.get(origin + path, allow_redirects=False, timeout=25)
    assert response.status_code == status, (path, response.status_code)
    return response


def check():
    assert canonical + '/sitemap.xml' in fetch('/robots.txt').text
    sitemap = ET.fromstring(fetch('/sitemap.xml').content)
    urls = {node.findtext('{*}loc'): node for node in sitemap}
    lessons = ['/ai-english-tutor', '/toefl-speaking-practice', '/ielts-speaking-practice']
    guides = ['/free', '/ai-speaking-partner', *lessons]
    pages = ['', *guides, '/pricing', '/about']
    assert len(urls) == len(sitemap) == 2 * len(pages)
    for prefix in ['', '/zh']:
        lang = 'zh' if prefix else 'en'
        for slug in pages:
            path = prefix + slug or '/'
            url = canonical + path
            en = canonical + (slug or '/')
            languages = {'en': en, 'zh': canonical + '/zh' + slug, 'x-default': en}
            assert {a.get('hreflang'): a.get('href') for a in urls[url].findall('{*}link')} == languages, path
            page = Page(fetch(path).text)
            tags = page.tags
            assert tags['html'][0]['lang'] == lang, path
            assert len(tags['h1']) == len(tags['title']) == 1, path
            meta = {m.get('name'): m.get('content') for m in tags['meta']}
            assert meta['description'] and 'noindex' not in meta['robots'], path
            assert [a['href'] for a in tags['link'] if a.get('rel') == 'canonical'] == [url], path
            assert {a['hreflang']: a['href'] for a in tags['link'] if 'hreflang' in a} == languages, path
            links = {a.get('href') for a in tags['a']}
            assert all((prefix + p or '/') in links for p in pages), (path, links)
            if not slug or slug in guides:
                assert any(t.get('id') == 'try' for t in tags['section']), path
                assert ('录下回答' if prefix else 'Record reply') in page.text, path
                assert ('听问题' if prefix else 'Listen') in page.text, path
                assert sum(b.get('aria-pressed') == 'false' for b in tags['button']) >= 2
                schemas = {entry.get('@type'): entry for entry in page.schemas}
                faq = schemas['FAQPage']
                assert len(faq['mainEntity']) >= 3
                for item in faq['mainEntity']:
                    assert item['name'] in page.text and item['acceptedAnswer']['text'] in page.text
            if not slug:
                types = {entry['@type'] for entry in page.schemas[0]['@graph']}
                assert {'WebSite', 'Organization', 'SoftwareApplication'} <= types
                if not prefix:
                    assert 'English speaking practice with AI' in page.text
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
