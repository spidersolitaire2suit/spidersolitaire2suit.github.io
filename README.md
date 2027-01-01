# Spider Solitaire 2 Suit

A small website for GitHub Pages. GitHub builds it by itself after every change.

## Add a new article

1. Open the folder `_posts` and choose **Add file**, then **Create new file**.
2. Name it like this: `2027-02-01-my-new-article.md` (date first, then the address of the page).
3. Copy the text from `_drafts/article-template.md` into it and change it.
4. Choose **Commit changes**. The article is online after about two minutes.

## Where things are

| File | What it is |
| --- | --- |
| `_config.yml` | Website name and your email |
| `index.html` | Home page text, title and description |
| `_includes/game.html` | The game table, buttons and options |
| `assets/js/spider-engine.js` | Rules and solver |
| `assets/js/spider-ui.js` | Drawing, moving cards and saving |
| `assets/js/spider-deals.js` | The winnable deals |
| `assets/game/` | Cards and table |
| `assets/css/` | The look of the website |
| `assets/img/guide/` | Pictures in the pages and articles |
| `_posts/` | Articles |

To change a Google title, edit `seo_title` at the top of that page. To change the description, edit `description`.
