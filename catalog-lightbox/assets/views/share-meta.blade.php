@props(['title', 'description' => null, 'image', 'url' => null, 'siteName'])

{{-- Link previews (Open Graph + Twitter). Crawlers only see the server's HTML, so a shared item has to be in the query string (?item=slug), never the hash.
     The list page reads ?item= and passes that item's title, description, 1200x630 JPG and ?item= URL; every other page passes the default picture.
     Keep <link rel="canonical"> on the bare list URL so ?item= variants don't compete in search. --}}
<meta property="og:type" content="website">
<meta property="og:site_name" content="{{ $siteName }}">
<meta property="og:title" content="{{ $title }}">
@if ($description)
    <meta property="og:description" content="{{ $description }}">
@endif
<meta property="og:url" content="{{ $url ?? url()->current() }}">
<meta property="og:image" content="{{ asset($image) }}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
