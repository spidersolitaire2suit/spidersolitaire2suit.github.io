---
title: "Contact Us"
seo_title: "Contact Us | Spider Solitaire 2 Suit"
description: "Report a problem with the Spider Solitaire game, suggest a feature, or correct something in an article."
permalink: /contact/
needs_email: true
sitemap: false
---

{% if site.contact_email and site.contact_email != "" %}Is something not working, or do you have an idea for the game? Write to us at [{{ site.contact_email }}](mailto:{{ site.contact_email }}).

## Reporting a game problem

These details help us find the cause:

- Your device and browser, such as Chrome on an Android phone
- The game number at the top of the table, and the number of suits
- What you did, what happened, and what you expected

{% else %}Our email address is not public yet. Please check this page again later.

{% endif %}If a card doesn't move, see [the six usual reasons](/blog/why-cant-i-move-or-deal-spider-solitaire/) first.
