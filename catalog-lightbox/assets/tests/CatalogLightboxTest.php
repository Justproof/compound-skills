<?php

/*
 * Feature tests for a catalog lightbox port. Replace Item, 'pages::catalog', 'items.show', the photo dir and the
 * add method with the site's own. Ported from rentals.pcdrama.com tests/Feature/CatalogTest.php and PublicSiteTest.php.
 * Gestures, history and the morph re-sync have no automated test: run the browser checklist in SKILL.md.
 */

use App\Models\Item;
use Livewire\Livewire;

test('each card photo opens the lightbox and still links to the item page, like its name', function () {
    $item = Item::factory()->create(['name' => 'Business laptop', 'slug' => 'business-laptop']);

    Livewire::test('pages::catalog')
        ->assertSeeHtml('data-lightbox-open="business-laptop"')
        ->assertSeeHtml('href="'.route('items.show', $item).'" data-lightbox-open="business-laptop"')
        ->assertSeeHtml('<dialog')
        ->assertSeeHtml('data-lightbox-item="business-laptop"');
});

test('the lightbox is left out when nothing is listed, and has no pills or arrows for one item', function () {
    Livewire::test('pages::catalog')->assertDontSeeHtml('data-lightbox');

    Item::factory()->create();

    Livewire::test('pages::catalog')
        ->assertSeeHtml('data-lightbox-item=')
        ->assertDontSeeHtml('data-lightbox-pill=')
        ->assertDontSeeHtml('data-lightbox-step=');
});

test('the lightbox shows the same price as the card', function () {
    Item::factory()->create(['slug' => 'ipad', 'price' => 4500]);

    // The price block renders twice, card first, then the panel
    Livewire::test('pages::catalog')->assertSeeInOrder(['$45', 'data-lightbox-item="ipad"', '$45'], false);
});

test('adding from the lightbox raises the quantity shown in its panel', function () {
    $item = Item::factory()->create(['slug' => 'ipad']);

    Livewire::test('pages::catalog')
        ->call('add', $item->id)
        ->assertSeeInOrder(['data-lightbox-item="ipad"', '1 on your list'], false)
        ->assertDispatched('item-added');
});

test('a link to an item previews that item', function () {
    Item::factory()->create(['name' => 'Business laptop', 'slug' => 'business-laptop']);

    $this->get('/?item=business-laptop')
        ->assertOk()
        ->assertSee('<meta property="og:image" content="'.asset('images/og/business-laptop.jpg').'">', false)
        ->assertSee('<meta property="og:url" content="'.route('home', ['item' => 'business-laptop']).'">', false)
        ->assertSee('<link rel="canonical" href="'.route('home').'">', false);

    $this->get('/?item=no-such-thing')->assertSee('<meta property="og:image" content="'.asset('images/og/default.jpg').'">', false);
});

test('every item photo has both sizes and a link-preview picture', function () {
    $photos = collect(glob(public_path('images/items/*.webp')))
        ->reject(fn (string $path): bool => str_ends_with($path, '-480.webp'))
        ->map(fn (string $path): string => basename($path, '.webp'));

    expect($photos)->not->toBeEmpty()
        ->and($photos->reject(fn (string $slug): bool => is_file(public_path("images/items/{$slug}-480.webp")))->all())->toBe([])
        ->and($photos->reject(fn (string $slug): bool => is_file(public_path("images/og/{$slug}.jpg")))->all())->toBe([]);
});
