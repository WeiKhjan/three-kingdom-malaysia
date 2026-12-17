# Second pass: Malay and Chinese Wikipedia

Read the articles with WebFetch (https://ms.wikipedia.org/wiki/<Title>, https://zh.wikipedia.org/wiki/<Title>). Do not script bulk
requests to the Wikipedia API: it rate-limits this container. Constituency pages ("<Seat> (kawasan persekutuan)" on ms) link to the
MPs who have articles, which is faster than guessing titles.

- Everyone in your list was already checked on English Wikipedia and has NO English article of their own. Look for their own article on
  Malay Wikipedia (https://ms.wikipedia.org/wiki/<Title>) and, for Chinese Malaysians, Chinese Wikipedia (https://zh.wikipedia.org/wiki/<Title>).
- Finding titles: Malay Wikipedia often uses the full name with bin/binti (e.g. "Mohamed Ghazali bin Jawi") or the short form
  ("Mohamed Ghazali Jawi"); try both. The constituency article (e.g. https://ms.wikipedia.org/wiki/Kuala_Kedah_(kawasan_persekutuan))
  and lists such as "Ahli Dewan Rakyat Malaysia ke-N" link to the MPs who have articles: following those links is usually faster than guessing.
  Chinese Wikipedia constituency pages are titled like "瓜拉吉打国会议席" / "居銮国会选区"; a web search for "<name> 国会议员" also helps.
- A red link (no article) means found:false: decide quickly and move on. Do not build bios from constituency tables or search snippets.
- Set `wiki_en` to null; add `"wiki": "ms:<Title>"` or `"wiki": "zh:<Title>"` for the article you used, and put its URL in `sources`.
- Many articles are short stubs: a bio of 30-60 English words from a stub is fine, as long as every fact is in the article.
  If the stub says nothing beyond the seat and years already in the record, set found:false.
- Translate faithfully into en/ms/zh/ta from the source article; do not add facts from memory.
