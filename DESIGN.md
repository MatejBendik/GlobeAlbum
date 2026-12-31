---
name: GlobeAlbum public home
description: A light travel magazine with an interactive globe as the lead image.
colors:
  citron: "#e3ee9c"
  citron-ink: "#253327"
  paper: "#f9f9f3"
  ink: "#1b2c25"
  muted-ink: "#52635a"
  rule: "#d7ded2"
  chart: "#e7eee4"
  chart-grid: "#48665916"
  embed-green: "#203d34"
  embed-ink: "#f3f5e9"
  embed-muted: "#cad9ce"
  focus: "#427857"
  paper-dark: "#151d1a"
  ink-dark: "#eef4e9"
  muted-ink-dark: "#bac8bf"
  rule-dark: "#3a4b41"
  chart-dark: "#24352e"
  chart-grid-dark: "#adcebb1f"
  embed-green-dark: "#202f29"
  focus-dark: "#c9e69e"
typography:
  display:
    fontFamily: "Bricolage Grotesque, Inter, Geist, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontWeight: 720
    lineHeight: 0.99
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Bricolage Grotesque, Inter, Geist, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontWeight: 720
    lineHeight: 0.99
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Bricolage Grotesque, Inter, Geist, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontWeight: 660
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Inter, Geist, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    lineHeight: 1.6
  style-label:
    fontSize: "12px"
    fontWeight: 580
rounded:
  control: "8px"
  frame: "14px"
spacing:
  content-max: "80rem"
  chart-cell: "40px"
components:
  create-globe:
    backgroundColor: "{colors.citron}"
    textColor: "{colors.citron-ink}"
    rounded: "{rounded.control}"
    padding: "0px 19px"
  globe-style:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.style-label}"
    rounded: "{rounded.control}"
  globe-style-selected:
    backgroundColor: "{colors.citron}"
    textColor: "{colors.citron-ink}"
  chart-frame:
    backgroundColor: "{colors.chart}"
    rounded: "{rounded.frame}"
  embed-frame:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.frame}"
---

# GlobeAlbum Public Home Design

## Overview

**Creative North Star** “Light travel magazine”

The public home page treats the interactive travel globe as the lead image of a magazine spread. Compact headlines, a chart grid and a coastal photograph carry the story from exploring a postcard to seeing the same album in a travel journal.

These tokens describe the public home page at `/`. The page uses the shared site header, footer, theme toggle and account controls. Studio, settings and the demo use the shared workspace styling.

**Key Characteristics**

- Off-white paper, deep green ink and a pale chart field.
- Citron for the main action and the selected globe style.
- One large interactive globe in the hero, followed by a Cinque Terre photograph and a live iframe example.

## Colors

Citron pairs with dark ink on the creation action and active style. It also picks out the text link in the deep green embed section. Paper and ink carry the header and editorial sections, muted ink carries supporting copy, and a fine rule separates captions and steps. The chart field uses a translucent grid behind the 3D globe.

The shared theme toggle switches the landing paper, ink, rules, chart and focus colors to their dark values. Citron stays consistent, and the sample iframe explicitly uses its light theme.

## Typography

Locally hosted Bricolage Grotesque sets the hero headline, section headings and travel journal title. Body copy and controls inherit the shared sans-serif stack. The lead headline uses `clamp(46px, 5.65vw, 86px)` on wider screens and `clamp(43px, 9.5vw, 64px)` on mobile. Section headings use `clamp(39px, 4.6vw, 64px)`. Lead and embed copy use `clamp(16px, 1.4vw, 19px)` and run up to `36ch`.

## Layout

The hero is a two-column spread with the headline and action on the left and the wider chart on the right. The photograph and its caption sit beside the three story steps. A full-width green section holds the embed explanation and its framed example.

The content gutters range from 24 to 48px on larger screens and from 16 to 24px at 760px and below. The chart height adapts at 1040px. At 760px the spreads stack, the hero globe follows the introduction and precedes the action, the three style buttons share a row, and the iframe changes from 16:10 to square. The shared header hides the two auxiliary landing links at that width.

## Elevation & Depth

Paper, chart fill and the green embed section create depth through color fields and hairline borders. The chart controls and primary action sit flat, while the shaded globe, postcard and photography provide visual depth.

## Shapes

The chart frame, coastal image and embed figure share the larger corner radius. The primary action, style selectors, globe control tray and inner iframe use the smaller radius. The chart clips its grid to the outer frame. The style swatches and the header brand mark are circular.

## Components

- **Creation action.** The hero uses a filled citron button with an up-right arrow. On hover, the arrow moves up and right over 160ms. Reduced motion removes the transition. The shared header uses an outlined version with a right arrow.
- **Interactive chart.** A title strip heads the 40px coordinate grid. The stage controls sit in the lower-right corner, with the selected place and globe style below the chart. The place list supplies controls when the globe is unavailable.
- **Style selector.** Dotted, Grayscale and Classic use circular swatches and a citron pressed state. Visible focus uses the landing focus color on paper and citron for the link in the green embed section.
- **Photo and embed.** The Cinque Terre photograph uses a 5:4 crop and a linked location caption. The travel journal figure uses a title and a live light-themed iframe of the same example globe.
