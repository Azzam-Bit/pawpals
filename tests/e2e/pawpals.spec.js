// @ts-check
const { test, expect } = require('@playwright/test');

const PAGES = [
    { file: 'index.html', title: 'Beranda', active: 'Beranda' },
    { file: 'about.html', title: 'Tentang', active: 'Tentang' },
    { file: 'pets.html', title: 'Hewan', active: 'Hewan' },
    { file: 'search.html', title: 'Cari Hewan', active: 'Cari' },
    { file: 'adopt.html', title: 'Adopsi', active: 'Adopsi' },
    { file: 'contact.html', title: 'Hubungi Kami', active: null }
];

const BASE_URL = 'http://127.0.0.1:4173/';

function trackErrors(page) {
    const errors = [];
    page.on('pageerror', error => errors.push('pageerror: ' + error.message));
    page.on('console', message => {
        if (message.type() === 'error') errors.push('console: ' + message.text());
    });
    page.on('response', response => {
        if (response.status() >= 400 && response.url().startsWith(BASE_URL)) {
            errors.push('http ' + response.status() + ' ' + response.url());
        }
    });
    return errors;
}

test.beforeEach(async ({ page }) => {
    // Jangan bergantung pada internet: Google Fonts dijawab kosong saat tes.
    await page.route('https://fonts.googleapis.com/**', route =>
        route.fulfill({ status: 200, contentType: 'text/css', body: '' })
    );
    await page.route('https://fonts.gstatic.com/**', route => route.abort());
});

for (const item of PAGES) {
    test(`halaman ${item.file} termuat tanpa error dan navigasi aktif benar`, async ({ page }) => {
        const errors = trackErrors(page);
        await page.goto('/' + item.file);
        await page.waitForLoadState('load');

        await expect(page).toHaveTitle('PawPals · ' + item.title);
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/);
        if (item.active) {
            await expect(page.locator('#navLinks a.active')).toHaveCount(1);
            await expect(page.locator('#navLinks a.active')).toHaveText(item.active);
            await expect(page.locator('#navLinks a.active')).toHaveAttribute('aria-current', 'page');
        } else {
            await expect(page.locator('#navLinks a.active')).toHaveCount(0);
        }

        const state = await page.evaluate(() => ({
            pets: window.PAWPALS_DATA?.pets?.length,
            year: document.querySelector('[data-current-year]')?.textContent,
            headerPosition: getComputedStyle(document.querySelector('header')).position,
            bodyBg: getComputedStyle(document.body).backgroundColor,
            overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth
        }));

        expect(state.pets).toBe(8);
        expect(state.year).toBe(String(new Date().getFullYear()));
        expect(state.headerPosition).toBe('sticky');
        expect(state.bodyBg).not.toBe('rgba(0, 0, 0, 0)');
        expect(state.overflow).toBe(false);
        expect(errors).toEqual([]);
    });
}

test('navigasi header, logo, footer, dan semua tautan internal berfungsi', async ({ page }) => {
    const errors = trackErrors(page);
    const navTargets = [
        ['Tentang', 'about.html', 'Tentang'],
        ['Hewan', 'pets.html', 'Hewan'],
        ['Cari', 'search.html', 'Cari'],
        ['Adopsi', 'adopt.html', 'Adopsi'],
        ['Beranda', 'index.html', 'Beranda']
    ];

    for (const [label, file, active] of navTargets) {
        await page.goto('/index.html');
        await page.locator('#navLinks a', { hasText: label }).click();
        await expect(page).toHaveURL(new RegExp(file.replace('.', '\\.') + '$'));
        await expect(page.locator('#navLinks a.active')).toHaveText(active);
    }

    await page.goto('/about.html');
    await page.locator('.logo a').click();
    await expect(page).toHaveURL(/index\.html$/);

    await page.goto('/index.html');
    await page.locator('footer a', { hasText: 'Hubungi Kami' }).click();
    await expect(page).toHaveURL(/contact\.html$/);

    // Semua href internal di semua halaman dapat diakses (tidak 404).
    const hrefs = new Set();
    for (const item of PAGES) {
        await page.goto('/' + item.file);
        const pageHrefs = await page.evaluate(() =>
            Array.from(document.querySelectorAll('a[href]'))
                .map(a => a.getAttribute('href'))
                .filter(href => href && !/^(https?:|mailto:|tel:|#)/.test(href))
        );
        pageHrefs.forEach(href => hrefs.add(href));
    }

    expect(hrefs.size).toBeGreaterThan(0);
    for (const href of hrefs) {
        const response = await page.request.get(new URL(href, BASE_URL).href);
        expect(response.status(), `tautan ${href}`).toBe(200);
    }

    // Tombol Adopsi pada kartu membawa deep-link ?pet=ID.
    await page.goto('/index.html');
    const firstAdoptHref = await page.locator('#featuredGrid .pet-card a').first().getAttribute('href');
    expect(firstAdoptHref).toBe('adopt.html?pet=1');
    await page.locator('#featuredGrid .pet-card a').first().click();
    await expect(page).toHaveURL(/adopt\.html\?pet=1$/);
    await expect(page.locator('#pet-option-1')).toBeChecked();

    expect(errors).toEqual([]);
});

test('katalog beranda dan halaman Hewan menampilkan jumlah hewan yang benar', async ({ page }) => {
    const errors = trackErrors(page);

    await page.goto('/index.html');
    await expect(page.locator('#featuredGrid .pet-card')).toHaveCount(4);
    await expect(page.locator('.testimonial-card')).toHaveCount(3);
    await expect(page.locator('.hero-stats div')).toHaveCount(3);
    const featuredNames = await page.locator('#featuredGrid .pet-name').allTextContents();
    expect(featuredNames).toEqual(['Milo', 'Luna', 'Coco', 'Bella']);

    await page.goto('/pets.html');
    await expect(page.locator('#allPetsGrid .pet-card')).toHaveCount(8);
    const allNames = await page.locator('#allPetsGrid .pet-name').allTextContents();
    expect(allNames).toEqual(['Milo', 'Luna', 'Coco', 'Bella', 'Max', 'Chloe', 'Charlie', 'Lucky']);

    expect(errors).toEqual([]);
});

test('pencarian, filter jenis, ringkasan, dan tombol clear berfungsi', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/search.html');

    await expect(page.locator('[data-filter]')).toHaveText([
        'Semua', '🐕 Anjing', '🐈 Kucing', '🐇 Kelinci', '🐹 Hamster', '🐦 Burung'
    ]);
    await expect(page.locator('[data-filter="all"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#searchResults .pet-card')).toHaveCount(8);

    const input = page.locator('#searchInput');
    const search = async keyword => {
        await input.fill(keyword);
        await input.press('Enter');
    };

    await search('luna');
    await expect(page.locator('#searchResults .pet-card')).toHaveCount(1);
    await expect(page.locator('#searchResults .pet-name')).toHaveText('Luna');
    await expect(page.locator('#searchSummary')).toContainText('1 hewan ditemukan');

    await search('anjing');
    await expect(page.locator('#searchResults .pet-card')).toHaveCount(3);

    await search('kucing');
    await expect(page.locator('#searchResults .pet-card')).toHaveCount(2);

    await search('KUCING');
    await expect(page.locator('#searchResults .pet-card')).toHaveCount(2);

    await search('  LuNa  ');
    await expect(page.locator('#searchResults .pet-card')).toHaveCount(1);

    await search('senior');
    await expect(page.locator('#searchResults .pet-name')).toHaveText('Lucky');

    await search('betina');
    await expect(page.locator('#searchResults .pet-card')).toHaveCount(4);

    await search('zzzz');
    await expect(page.locator('#searchResults .pet-card')).toHaveCount(0);
    await expect(page.locator('#noResults')).toBeVisible();
    await expect(page.locator('#searchSummary')).toHaveText('Tidak ada hewan yang cocok dengan filter ini.');

    // Filter chip mengosongkan kata kunci dan menandai tombol aktif.
    await page.locator('[data-filter="kucing"]').click();
    await expect(input).toHaveValue('');
    await expect(page.locator('#searchResults .pet-card')).toHaveCount(2);
    await expect(page.locator('[data-filter="kucing"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-filter="all"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#searchSummary')).toHaveText('2 hewan ditemukan · jenis Kucing');

    // Filter tetap berlaku saat kata kunci baru diketik.
    await search('luna');
    await expect(page.locator('#searchResults .pet-card')).toHaveCount(1);

    await page.locator('[data-filter="anjing"]').click();
    await expect(page.locator('#searchResults .pet-card')).toHaveCount(3);
    await expect(page.locator('#noResults')).toBeHidden();

    // Tombol clear bawaan input[type=search] memicu event "search".
    await page.locator('[data-filter="all"]').click();
    await search('luna');
    await expect(page.locator('#searchResults .pet-card')).toHaveCount(1);
    await page.locator('#searchInput').evaluate(el => {
        el.value = '';
        el.dispatchEvent(new Event('search', { bubbles: true }));
    });
    await expect(page.locator('#searchResults .pet-card')).toHaveCount(8);

    // Escape pada input pencarian juga mengosongkan dan mengembalikan semua hasil.
    await search('luna');
    await expect(page.locator('#searchResults .pet-card')).toHaveCount(1);
    await input.press('Escape');
    await expect(input).toHaveValue('');
    await expect(page.locator('#searchResults .pet-card')).toHaveCount(8);

    expect(errors).toEqual([]);
});

test('Night Mode tersimpan, mengikuti preferensi sistem, dan tidak dikunci oleh pilihan manual', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/index.html');

    const root = page.locator('html');
    const toggle = page.locator('.theme-toggle');
    await expect(root).not.toHaveAttribute('data-theme', 'dark');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle).toHaveAttribute('aria-label', 'Aktifkan Night Mode');

    await toggle.click();
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle).toHaveAttribute('aria-label', 'Aktifkan Light Mode');
    expect(await page.evaluate(() => localStorage.getItem('pawpals-theme'))).toBe('dark');

    await page.goto('/about.html');
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('.theme-toggle')).toHaveAttribute('aria-pressed', 'true');

    await page.reload();
    await expect(root).toHaveAttribute('data-theme', 'dark');

    await page.locator('.theme-toggle').click();
    await expect(root).not.toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => localStorage.getItem('pawpals-theme'))).toBe('light');

    // Tanpa pilihan tersimpan, tema mengikuti prefers-color-scheme secara live.
    await page.evaluate(() => localStorage.removeItem('pawpals-theme'));
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.reload();
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('.theme-toggle')).toHaveAttribute('aria-label', 'Aktifkan Light Mode');

    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBeNull();

    // Pilihan manual tidak ditimpa perubahan preferensi sistem.
    await page.locator('.theme-toggle').click();
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await page.waitForTimeout(100);
    await expect(root).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => localStorage.getItem('pawpals-theme'))).toBe('dark');

    expect(errors).toEqual([]);
});

test('form adopsi: validasi, opsi Lainnya, deep-link, keyboard, reset, dan tidak menyimpan PII', async ({ page }) => {
    const errors = trackErrors(page);

    await page.goto('/adopt.html?pet=2');
    await expect(page.locator('input[name="petChoice"]')).toHaveCount(9);
    await expect(page.locator('#pet-option-2')).toBeChecked();
    await expect(page.locator('#petSelectionFeedback')).toHaveText('Anda memilih: Luna (Kucing)');

    await page.goto('/adopt.html?pet=999');
    await expect(page.locator('input[name="petChoice"]:checked')).toHaveCount(0);

    // Deep-link ke opsi Lainnya.
    await page.goto('/adopt.html?pet=other');
    await expect(page.locator('#pet-option-other')).toBeChecked();
    await expect(page.locator('#otherPetFields')).toBeVisible();
    await expect(page.locator('#otherPetName')).toHaveAttribute('required', '');

    // Submit kosong.
    await page.goto('/adopt.html');
    await page.locator('#adoptSubmit').click();
    await expect(page.locator('.form-error:visible')).toHaveText([
        'Nama lengkap wajib diisi.',
        'Alamat email wajib diisi.',
        'Nomor telepon wajib diisi.',
        'Pilih hewan yang ingin diadopsi terlebih dahulu.'
    ]);
    await expect(page.locator('#adoptStatus')).toContainText('Periksa kembali field');
    await expect(page.locator('.toast')).toContainText('Data belum lengkap');

    // Error hilang saat diperbaiki, isian tidak dihapus.
    await page.locator('#fullname').fill('Andi');
    await expect(page.locator('#fullname-error')).toBeHidden();
    await page.locator('#email').fill('bukan-email');
    await page.locator('#phone').fill('123');
    await page.locator('#pet-option-1').check();
    await page.locator('#adoptSubmit').click();
    await expect(page.locator('#email-error')).toHaveText('Format email belum benar. Contoh: nama@domain.com');
    await expect(page.locator('#phone-error')).toHaveText('Nomor telepon terlalu pendek, minimal 7 digit.');
    await expect(page.locator('#fullname')).toHaveValue('Andi');
    await expect(page.locator('#petChoice-error')).toBeHidden();

    // Nama hanya spasi tetap ditolak.
    await page.locator('#fullname').fill('   ');
    await page.locator('#email').fill('andi@example.com');
    await page.locator('#phone').fill('+62 812 3456 7890');
    await page.locator('#adoptSubmit').click();
    await expect(page.locator('#fullname-error')).toHaveText('Nama lengkap wajib diisi.');
    await page.locator('#fullname').fill('Andi Wijaya');

    // Opsi Lainnya membuka kolom tambahan wajib.
    await page.locator('#pet-option-other').check();
    await expect(page.locator('#otherPetFields')).toBeVisible();
    await expect(page.locator('#otherPetName')).toHaveAttribute('required', '');
    await page.locator('#adoptSubmit').click();
    await expect(page.locator('#otherPetName-error')).toHaveText('Nama atau ciri hewan wajib diisi.');

    // Kembali ke hewan biasa menyembunyikan kolom Lainnya.
    await page.locator('#pet-option-1').check();
    await expect(page.locator('#otherPetFields')).toBeHidden();
    await expect(page.locator('#petSelectionFeedback')).toHaveText('Anda memilih: Milo (Anjing)');

    // Submit valid -> mode demo, isian dipertahankan, tidak ada PII tersimpan.
    await page.locator('#pet-option-other').check();
    await page.locator('#otherPetName').fill('Kucing Persia');
    await page.locator('#otherPetType').fill('Persia');
    await page.locator('#message').fill('Rumah saya tenang.');
    await page.locator('#adoptSubmit').click();
    await expect(page.locator('#adoptSubmit')).toBeEnabled();
    await expect(page.locator('#adoptStatus')).toContainText('Formulir tervalidasi (mode demo)');
    await expect(page.locator('#adoptStatus')).toContainText('belum dikirim dan tidak disimpan');
    await expect(page.locator('.toast').last()).toContainText('Tervalidasi (mode demo)');
    await expect(page.locator('#fullname')).toHaveValue('Andi Wijaya');
    await expect(page.locator('#message')).toHaveValue('Rumah saya tenang.');

    const stored = await page.evaluate(() => JSON.stringify(localStorage));
    expect(stored).not.toContain('Andi Wijaya');
    expect(stored).not.toContain('andi@example.com');
    expect(stored).not.toContain('081234567890');

    // Reset mengembalikan semuanya, termasuk error/status dan pilihan.
    await page.locator('button[type="reset"]').click();
    await expect(page.locator('#fullname')).toHaveValue('');
    await expect(page.locator('input[name="petChoice"]:checked')).toHaveCount(0);
    await expect(page.locator('#otherPetFields')).toBeHidden();
    await expect(page.locator('#adoptStatus')).toHaveText('');
    await expect(page.locator('#otherPetName-error')).toBeHidden();

    // Navigasi keyboard radio: panah dan spasi.
    await page.locator('#pet-option-2').check();
    await page.locator('#pet-option-2').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#pet-option-3')).toBeChecked();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#pet-option-2')).toBeChecked();
    await page.locator('#pet-option-5').focus();
    await page.keyboard.press('Space');
    await expect(page.locator('#pet-option-5')).toBeChecked();

    expect(errors).toEqual([]);
});

test('form kontak dan newsletter: validasi jujur mode demo tanpa menyimpan email', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/contact.html');

    await page.locator('#contactForm button[type="submit"]').click();
    await expect(page.locator('#contactForm .form-error:visible')).toHaveText([
        'Nama wajib diisi.',
        'Alamat email wajib diisi.',
        'Pesan wajib diisi.'
    ]);
    await expect(page.locator('#contactStatus')).toContainText('Periksa kembali field');

    await page.locator('#contactName').fill('Sari');
    await page.locator('#contactEmail').fill('bukan-email');
    await page.locator('#contactMessage').fill('Halo PawPals');
    await page.locator('#contactForm button[type="submit"]').click();
    await expect(page.locator('#contactEmail-error')).toHaveText('Format email belum benar. Contoh: nama@domain.com');

    await page.locator('#contactEmail').fill('sari@example.com');
    await page.locator('#contactForm button[type="submit"]').click();
    await expect(page.locator('#contactForm button[type="submit"]')).toBeEnabled();
    await expect(page.locator('#contactStatus')).toContainText('Pesan tervalidasi (mode demo)');
    await expect(page.locator('#contactStatus')).toContainText(/belum dikirim dan tidak disimpan/i);
    await expect(page.locator('#contactMessage')).toHaveValue('Halo PawPals');

    // Newsletter invalid.
    await page.locator('#newsletterEmail').fill('bukan-email');
    await page.locator('#newsletterForm button[type="submit"]').click();
    await expect(page.locator('#newsletterStatus')).toHaveText('Format email belum benar. Contoh: nama@domain.com');
    await expect(page.locator('#newsletterEmail')).toHaveAttribute('aria-invalid', 'true');

    // Mengetik ulang membersihkan status error.
    await page.locator('#newsletterEmail').fill('sari@example.com');
    await expect(page.locator('#newsletterStatus')).toHaveText('');
    await expect(page.locator('#newsletterEmail')).not.toHaveAttribute('aria-invalid', 'true');
    await page.locator('#newsletterForm button[type="submit"]').click();
    await expect(page.locator('#newsletterForm button[type="submit"]')).toBeEnabled();
    await expect(page.locator('#newsletterStatus')).toContainText('Email valid, tetapi mode demo');
    await expect(page.locator('#newsletterStatus')).toContainText('tidak dikirim dan tidak disimpan');

    // Tidak ada PII yang disimpan di localStorage.
    const storage = await page.evaluate(() => ({ ...localStorage }));
    expect(Object.keys(storage)).toEqual([]);
    expect(JSON.stringify(storage)).not.toContain('sari@example.com');

    expect(errors).toEqual([]);
});

test('toast dibatasi maksimal 3 dan tombol tutup berfungsi', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/contact.html');

    await page.locator('#newsletterEmail').fill('test@example.com');
    for (let i = 0; i < 5; i += 1) {
        await page.locator('#newsletterForm button[type="submit"]').click();
        await page.waitForTimeout(40);
    }
    await expect(page.locator('#newsletterForm button[type="submit"]')).toBeEnabled();
    const toastCount = await page.locator('#toastContainer .toast').count();
    expect(toastCount).toBeGreaterThan(0);
    expect(toastCount).toBeLessThanOrEqual(3);

    await page.locator('#toastContainer .toast-close').first().click();
    await expect.poll(() => page.locator('#toastContainer .toast').count()).toBeLessThan(toastCount);

    expect(errors).toEqual([]);
});

test('responsif 320-768px tanpa scroll horizontal dan menu hamburger berfungsi', async ({ page }) => {
    const errors = trackErrors(page);

    for (const width of [320, 360, 414, 768]) {
        await page.setViewportSize({ width, height: 800 });
        for (const item of PAGES) {
            await page.goto('/' + item.file);
            const metrics = await page.evaluate(() => {
                const vw = document.documentElement.clientWidth;
                const offenders = Array.from(document.querySelectorAll('body *'))
                    .filter(el => {
                        const rect = el.getBoundingClientRect();
                        return rect.width > 0 && (rect.right > vw + 1 || rect.left < -1);
                    })
                    .map(el => el.tagName + '.' + (typeof el.className === 'string' ? el.className : ''));
                return { vw, sw: document.documentElement.scrollWidth, offenders };
            });
            expect(metrics.offenders, `${item.file} @ ${width}px`).toEqual([]);
            expect(metrics.sw, `${item.file} @ ${width}px`).toBeLessThanOrEqual(metrics.vw);
        }
    }

    // Tentang & Kontak menjadi satu kolom di layar sempit.
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/about.html');
    const aboutColumns = await page.locator('.about-split').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(aboutColumns).toBe(1);
    await page.goto('/contact.html');
    const contactColumns = await page.locator('.contact-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(contactColumns).toBe(1);

    // Menu mobile: tertutup tidak boleh dapat difokus (visibility hidden).
    await page.goto('/index.html');
    const toggle = page.locator('.nav-toggle');
    const nav = page.locator('#navLinks');
    await expect(toggle).toBeVisible();
    await expect(nav).toHaveCSS('visibility', 'hidden');
    const forcedFocus = await page.evaluate(() => {
        const link = document.querySelector('#navLinks a');
        link.focus();
        return document.activeElement === link;
    });
    expect(forcedFocus).toBe(false);

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(nav).toHaveClass(/open/);
    await expect(nav).toHaveCSS('visibility', 'visible');
    await page.locator('#navLinks a').first().focus();
    expect(await page.evaluate(() => document.activeElement.textContent)).toBe('Beranda');

    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(nav).not.toHaveClass(/open/);
    await expect(nav).toHaveCSS('visibility', 'hidden');
    expect(await page.evaluate(() => document.activeElement.classList.contains('nav-toggle'))).toBe(true);

    // Klik di luar menutup menu.
    await toggle.click();
    await expect(nav).toHaveClass(/open/);
    await page.mouse.click(5, 500);
    await expect(nav).not.toHaveClass(/open/);

    // Klik tautan menutup menu dan berpindah halaman.
    await toggle.click();
    await page.locator('#navLinks a', { hasText: 'Tentang' }).click();
    await expect(page).toHaveURL(/about\.html$/);

    // Di desktop tombol hamburger disembunyikan dan menu terlihat.
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto('/index.html');
    await expect(toggle).toBeHidden();
    await expect(nav).toHaveCSS('visibility', 'visible');
    await expect(page.locator('#navLinks a').first()).toBeVisible();

    expect(errors).toEqual([]);
});

test('audit aksesibilitas dasar: id unik, label, referensi ARIA, dan tombol bertipe', async ({ page }) => {
    const errors = trackErrors(page);

    for (const item of PAGES) {
        await page.goto('/' + item.file);
        const issues = await page.evaluate(() => {
            const result = { duplicateIds: [], badLabels: [], badAriaRefs: [], unlabeledControls: [], buttonsWithoutType: [] };
            const ids = Array.from(document.querySelectorAll('[id]')).map(el => el.id);
            result.duplicateIds = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];

            document.querySelectorAll('label[for]').forEach(label => {
                if (!document.getElementById(label.htmlFor)) result.badLabels.push(label.htmlFor);
            });

            ['aria-describedby', 'aria-labelledby', 'aria-controls'].forEach(attr => {
                document.querySelectorAll('[' + attr + ']').forEach(el => {
                    el.getAttribute(attr).split(/\s+/).forEach(id => {
                        if (id && !document.getElementById(id)) result.badAriaRefs.push(attr + '=' + id);
                    });
                });
            });

            document.querySelectorAll('input:not([type="hidden"]), textarea, select').forEach(control => {
                const hasLabel = control.id && document.querySelector('label[for="' + control.id + '"]');
                const hasAria = control.getAttribute('aria-label') || control.getAttribute('aria-labelledby');
                const wrapped = control.closest('label');
                if (!hasLabel && !hasAria && !wrapped) result.unlabeledControls.push(control.name || control.id || control.tagName);
            });

            document.querySelectorAll('button').forEach(button => {
                if (!button.getAttribute('type')) result.buttonsWithoutType.push(button.textContent.trim() || button.getAttribute('aria-label') || 'button');
            });

            return result;
        });

        expect(issues, item.file).toEqual({
            duplicateIds: [],
            badLabels: [],
            badAriaRefs: [],
            unlabeledControls: [],
            buttonsWithoutType: []
        });
    }

    expect(errors).toEqual([]);
});
