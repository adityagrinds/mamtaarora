# Dr. Mamta Arora: portfolio website

The personal website of Dr. Mamta Arora, Associate Professor of Computer Science & Technology at Manav Rachna University, Faridabad. It brings together the subjects she teaches, her publications and patents, projects, talks and awards.

[![Home page of the website, with Dr. Arora's portrait and name](docs/preview.jpg)](https://mamta-arora.vercel.app/)

**Live site: <https://mamta-arora.vercel.app/>**

## What is on the site

- **Subjects:** four courses, each with a drawing made of particles that react to the pointer
- **Papers and patents:** 55 publications and 21 patent and design records, with search, sorting, a theme filter, a year chart and one-click citations
- **Projects, talks and skills**
- **Recognition:** a photo reel to swipe, drag or step through, with awards, training and career history
- **Contact:** email links with the subject already filled in

The layout adapts to phones (upright and sideways), tablets, laptops and large monitors. Visitors who ask their device for reduced motion get a still version.

## Run it

There is nothing to install or build. Download the repository and open `index.html` in a browser.

To use a local server instead:

```sh
git clone https://github.com/adityagrinds/mamtaarora.git
cd mamtaarora
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Update the content

| To change | Edit |
| --- | --- |
| Papers and patents | `js/data.js` |
| All other text | `index.html` |
| Colours, fonts and spacing | the variables at the top of `css/style.css` |
| Photos | `images/`, the photo reel in `index.html`, and the `PHOTOS` list in `js/main.js` (keep both in the same order) |

A paper is one line in `js/data.js`:

```js
[year, 'theme', 'Title', 'Authors', 'Venue', 'DOI or link', citations],
```

Use a theme key that already appears in that file. Citation counts were taken from Google Scholar in December 2026 and do not update by themselves.

## Deployment

The site is hosted on [Vercel](https://vercel.com). It is a static site, so it needs no framework preset, build command or environment variables: the repository root is served as it is.

## Files

```
index.html          page content
css/style.css       all styles
js/data.js          papers and patents
js/main.js          navigation, search, photo reel, scroll animation
js/particles.js     the particle drawings
js/vendor/          GSAP, ScrollTrigger, SplitText, Lenis
fonts/              Boska, Switzer
images/             portrait and event photos
docs/               preview image for this README
```

## Built with

Plain HTML, CSS and JavaScript, with [GSAP](https://gsap.com) and [Lenis](https://github.com/darkroomengineering/lenis) for motion. The typefaces are Boska and Switzer from [Fontshare](https://www.fontshare.com). Each keeps its own licence.

The photographs, text and research records belong to Dr. Arora and their respective owners. Please ask before reusing them.
