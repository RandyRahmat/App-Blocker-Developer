package expo.modules.blockerengine

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Rect
import android.net.Uri
import android.os.Build
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Lightweight browser address-bar inspector for offline website/URL blocking via AccessibilityService.
 * Combines an extensive catalog of popular & niche Android browsers (Chrome, Brave, Vivaldi, Zen,
 * Helium, Titanium, Firefox, Opera, Samsung, DuckDuckGo, Kiwi, Cromite, Via, etc.) with dynamic
 * PackageManager BROWSABLE intent discovery so virtually any installed browser is supported.
 */
object WebsiteBlockerDetector {
  private val BROWSER_URL_BAR_IDS = mapOf(
    // Chrome & Chromium forks
    "com.android.chrome" to listOf("url_bar", "search_box_text"),
    "com.chrome.beta" to listOf("url_bar", "search_box_text"),
    "com.chrome.dev" to listOf("url_bar", "search_box_text"),
    "com.chrome.canary" to listOf("url_bar", "search_box_text"),
    "com.brave.browser" to listOf("url_bar"),
    "com.brave.browser_beta" to listOf("url_bar"),
    "com.brave.browser_nightly" to listOf("url_bar"),
    "com.microsoft.emmx" to listOf("url_bar"),
    "com.microsoft.emmx.beta" to listOf("url_bar"),
    "com.microsoft.emmx.dev" to listOf("url_bar"),
    "com.microsoft.emmx.canary" to listOf("url_bar"),
    "com.vivaldi.browser" to listOf("url_bar"),
    "com.vivaldi.browser.snapshot" to listOf("url_bar"),
    "com.kiwibrowser.browser" to listOf("url_bar"),
    "org.cromite.cromite" to listOf("url_bar"),
    "org.bromite.bromite" to listOf("url_bar"),
    "app.vanadium.browser" to listOf("url_bar"),
    "org.thorium.browser" to listOf("url_bar"),
    "com.alex313031.thorium" to listOf("url_bar"),
    "net.imput.helium" to listOf("url_bar"),
    "com.helium.browser" to listOf("url_bar"),
    "org.helium.browser" to listOf("url_bar"),
    "org.ungoogled.chromium.stable" to listOf("url_bar"),
    "org.ungoogled.chromium" to listOf("url_bar"),
    "us.spotco.mulch" to listOf("url_bar"),
    "company.thebrowser.arc" to listOf("url_bar", "omnibox", "search_bar"),
    "net.quetta.browser" to listOf("url_bar"),
    "com.lemur.browser.android" to listOf("url_bar"),
    "site.mises.browser" to listOf("url_bar"),
    "com.berry.browser" to listOf("url_bar", "url_edit", "address_bar"),
    "com.mycompany.app.soulbrowser" to listOf("url_bar", "url_edit", "address_bar", "et_url"),
    "mark.via.gp" to listOf("url_bar", "address_bar", "url"),
    "mark.via" to listOf("url_bar", "address_bar", "url"),
    "net.onecook.browser" to listOf("url_bar", "address_bar", "url_edit"),
    "com.oh.bro" to listOf("url_bar", "address_bar", "url"),
    "com.pure.mini.browser" to listOf("url_bar", "address_bar", "url_edit"),
    "com.stoutner.privacybrowser.standard" to listOf("url_edittext", "url_bar"),
    "com.stoutner.privacybrowser.free" to listOf("url_edittext", "url_bar"),
    "br.marcelo.monumentbrowser" to listOf("url_bar", "address_bar"),
    "com.titanium.browser" to listOf("url_bar", "address_bar", "url_edit", "url"),
    "com.titanium.webbrowser" to listOf("url_bar", "address_bar", "url_edit", "url"),
    "acr.browser.lightning" to listOf("search", "url_bar"),
    "acr.browser.barebones" to listOf("search", "url_bar"),
    "de.baumann.browser" to listOf("main_omnibox_input", "url_bar"),
    "com.cookiegames.smartcookie" to listOf("search", "url_bar"),
    "org.lineageos.jelly" to listOf("url_bar"),
    "org.codeaurora.snap.browser" to listOf("url_bar", "url"),

    // Gecko / Firefox & forks (including Zen, Mull, Fennec, IronFox, Waterfox, IceRaven, Tor)
    "org.mozilla.firefox" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.mozilla.firefox_beta" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.mozilla.fenix" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.mozilla.focus" to listOf("mozac_browser_toolbar_url_view", "display_url"),
    "org.mozilla.klar" to listOf("mozac_browser_toolbar_url_view", "display_url"),
    "app.zen_browser.zen" to listOf("mozac_browser_toolbar_url_view", "url_bar_title", "url_bar"),
    "io.github.zen_browser" to listOf("mozac_browser_toolbar_url_view", "url_bar_title", "url_bar"),
    "com.zen.browser" to listOf("mozac_browser_toolbar_url_view", "url_bar_title", "url_bar"),
    "us.spotco.fennec_dos" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.mozilla.fennec_fdroid" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.ironfoxoss.ironfox" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "net.waterfox.android" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "io.github.forkmaintainers.iceraven" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.torproject.torbrowser" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.torproject.torbrowser_alpha" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "io.gitlab.librewolf_community.browser" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),

    // Samsung, Opera, DuckDuckGo, Privacy, OEM, & Regional Browsers
    "com.sec.android.app.sbrowser" to listOf("location_bar_edit_text", "url_bar"),
    "com.sec.android.app.sbrowser.beta" to listOf("location_bar_edit_text", "url_bar"),
    "com.opera.browser" to listOf("url_field", "url_bar"),
    "com.opera.browser.beta" to listOf("url_field", "url_bar"),
    "com.opera.mini.native" to listOf("url_field", "url_bar"),
    "com.opera.mini.native.beta" to listOf("url_field", "url_bar"),
    "com.opera.gx" to listOf("url_field", "url_bar"),
    "com.opera.touch" to listOf("url_field", "url_bar"),
    "com.duckduckgo.mobile.android" to listOf("omnibarTextInput", "omnibartextinput"),
    "com.ecosia.android" to listOf("url_bar"),
    "com.startpage.mobile" to listOf("url_bar", "address_bar", "omnibar"),
    "com.UCMobile.intl" to listOf("url_bar", "address_bar"),
    "com.uc.browser.en" to listOf("url_bar", "address_bar"),
    "com.mi.globalbrowser" to listOf("url_bar", "search_hint"),
    "com.mi.globalbrowser.mini" to listOf("url_bar", "search_hint"),
    "com.android.browser" to listOf("url_bar", "url"),
    "com.huawei.browser" to listOf("url_bar", "search_box"),
    "com.heytap.browser" to listOf("url_bar", "address_bar", "search_box"),
    "com.coloros.browser" to listOf("url_bar", "address_bar", "search_box"),
    "com.oppo.browser" to listOf("url_bar", "address_bar", "search_box"),
    "com.vivo.browser" to listOf("url_bar", "address_bar", "search_box"),
    "com.asus.browser" to listOf("url_bar", "address_bar"),
    "com.lge.browser" to listOf("url_bar", "address_bar"),
    "com.yandex.browser" to listOf("url_bar", "bro_omnibar_address_title_text"),
    "com.yandex.browser.lite" to listOf("url_bar", "bro_omnibar_address_title_text"),
    "com.yandex.browser.beta" to listOf("url_bar", "bro_omnibar_address_title_text"),
    "com.naver.whale" to listOf("url_bar", "address_bar"),
    "com.cloudmosa.puffinFree" to listOf("url_bar", "address_bar"),
    "com.cloudmosa.puffin" to listOf("url_bar", "address_bar"),
    "com.transsion.phoenix" to listOf("url_bar", "address_bar", "search_box"),
    "com.alohamobile.browser" to listOf("url_bar", "address_bar", "search_bar"),
    "com.cake.browser" to listOf("url_bar", "address_bar"),
    "com.chimbori.hermitcrab" to listOf("url_bar", "address_bar"),
    "arun.com.chromer" to listOf("url_bar", "address_bar"),
    "jp.co.fenrir.android.sleipnir" to listOf("url_bar", "address_bar"),
    "com.mx.browser" to listOf("url_bar", "address_bar"),
    "mobi.mgeek.TunnyBrowser" to listOf("url_bar", "address_bar"),
    "com.jio.web" to listOf("url_bar", "address_bar")
  )

  private val GENERIC_URL_ID_HINTS = listOf(
    "url_bar",
    "url_field",
    "url_edit",
    "url_edittext",
    "url_text",
    "url_input",
    "address_bar",
    "address_input",
    "location_bar_edit_text",
    "mozac_browser_toolbar_url_view",
    "url_bar_title",
    "display_url",
    "omnibartextinput",
    "omnibox",
    "main_omnibox_input",
    "bro_omnibar_address_title_text",
    "toolbar_url",
    "search_box_text",
    "et_url"
  )

  private val STRICT_URL_REGEX =
    Regex("^(https?://)?[a-z0-9-]+(\\.[a-z0-9-]+)+(:\\d+)?(/.*)?$")
  private val TLD_ONLY_REGEX = Regex("^[a-z]{2,12}$")
  private val NON_ALNUM_REGEX = Regex("[^a-z0-9]+")

  const val FEATURE_ADULT_CONTENT = "adult_content"

  private val ADULT_TLDS = setOf(".xxx", ".porn", ".adult", ".sex")

  /**
   * Comprehensive offline dataset of top global, Asian/JAV, Hentai/Doujin/Manhwa-18+,
   * Creator/Leak, Live Cam, Adult Forum, AI-NSFW, and Indonesian/SEA 18+ root domains.
   * Evaluated in O(1) via dot-boundary suffix lookup (automatically covers all subdomains).
   */
  private val ADULT_ROOT_DOMAINS = setOf(
    // 1. Tier-1 Global Tubes & Aggregators
    "pornhub.com", "pornhub.org", "pornhubpremium.com", "modelhub.com",
    "xvideos.com", "xvideos2.com", "xvideos3.com", "xvideos4.com", "xvideos5.com",
    "xvideos.es", "xvideos.red", "xv-ru.com",
    "xnxx.com", "xnxx2.com", "xnxx3.com", "xnxx.tv", "xnxx.gold", "xnxx.health", "xnxx.es",
    "xhamster.com", "xhamster2.com", "xhamster3.com", "xhamster18.com", "xhamster19.com",
    "xhamster.desi", "xhamster.live", "xhamsterlive.com",
    "spankbang.com", "spankbang.party",
    "eporner.com", "hqporner.com", "daftsex.com", "sxyprn.com", "sxyprn.net",
    "yourporn.sexy", "biqle.ru", "biqle.com", "noodlemagazine.com",
    "redtube.com", "youporn.com", "tube8.com", "xtube.com", "thumbzilla.com",
    "pornhd.com", "porn.com", "porntrex.com", "pornone.com", "porndig.com",
    "pornhat.com", "porngo.com", "pornktube.com", "porndoe.com", "porn300.com",
    "pornmd.com", "pornhits.com", "pornkai.com", "porntube.com", "pornwhite.com",
    "pornzog.com", "pornheed.com", "pornerbros.com", "pornoxo.com", "pornrabbit.com",
    "pornpics.com", "pornpics.de", "porn00.org", "porndish.com", "pornflip.com",
    "pornhoarder.tv", "pornky.com", "pornmz.com", "pornseed.net", "pornve.com",
    "pornwatch.ws", "pornxp.com", "proporn.com",
    "beeg.com", "txxx.com", "upornia.com", "hclips.com", "hotmovs.com",
    "vjav.com", "voyeurhit.com", "tubecup.com", "thegay.com", "shemalez.com",
    "tnaflix.com", "empflix.com", "moviefap.com", "slutload.com",
    "youjizz.com", "jizzbunker.com", "drtuber.com", "nuvid.com", "sunporno.com",
    "4tube.com", "fux.com", "fuq.com", "gotporn.com", "dinotube.com",
    "lobstertube.com", "melonstube.com", "tubegalore.com", "tuberel.com", "alohatube.com",
    "apetube.com", "fapvid.com", "fapdu.com", "fapcat.com", "faphouse.com",
    "ixxx.com", "ok.xxx", "zbporn.com", "xbabe.com", "vporn.com",
    "tiava.com", "cliphunter.com", "keezmovies.com", "extremetube.com", "perfectgirls.net",
    "3movs.com", "alotporn.com", "alphaporno.com", "analdin.com", "befuck.com",
    "boysfood.com", "bravoteens.com", "drunkenstepfather.com", "hdporn.net", "hellporno.com",
    "iceporn.com", "ypmate.com", "ashemaletube.com", "anysex.com", "anyporn.com",
    "crocotube.com", "cumlouder.com", "dansmovies.com", "definebabe.com", "dirtyship.com",
    "eroprofile.com", "fineartteens.com", "freeomovie.to", "freeporn.com", "fullporner.com",
    "goodporn.to", "hdsex.org", "homemoviestube.com", "hornbunny.com", "hot-sex-tube.com",
    "huge6.com", "luxuretv.com", "maturetube.com", "milfzr.com", "motherless.com",
    "heavy-r.com", "efukt.com", "crazyshit.com", "oopsmovs.com", "paradisehill.cc",
    "pervclips.com", "pichunter.com", "pinkrod.com", "plusone8.com", "pussyspace.com",
    "redwap.me", "sex.com", "sexu.com", "shameless.com", "shooshtime.com",
    "spankwire.com", "stileproject.com", "submityourflicks.com", "tastyblacks.com", "teensnow.com",
    "theclassicporn.com", "tizam.pw", "trendyporn.com", "tubewolf.com", "tubxporn.com",
    "ukdevilz.com", "veporns.com", "vidz7.com", "watchmygf.me", "wetplace.com",
    "whoreshub.com", "wankoz.com", "xfreehd.com", "xmoviesforyou.com", "xozilla.com",
    "xpee.com", "x-x-x.tube", "xxxfiles.com", "xxxbunker.com", "xxxymovies.com",
    "yespornplease.to", "yespornplease.sexy", "youngpornvideos.com",
    "iafd.com", "freeones.com", "babepedia.com", "boobpedia.com",

    // 2. Major Adult Studios, Paywall Networks & VR Porn
    "brazzers.com", "brazzersnetwork.com", "bangbros.com", "realitykings.com",
    "naughtyamerica.com", "mofos.com", "twistys.com", "babes.com", "digitalplayground.com",
    "wicked.com", "vixen.com", "blacked.com", "blackedraw.com", "tushy.com",
    "tushyraw.com", "deeper.com", "slayed.com", "milfy.com", "wifey.com",
    "adulttime.com", "evilangel.com", "julesjordan.com", "manuelferrara.com", "kink.com",
    "teamskeet.com", "mylf.com", "nubiles.net", "nubilefilms.com", "stepsiblingscaught.com",
    "familytherapyxxx.com", "fakehub.com", "faketaxi.com", "publicagent.com", "czechhunter.com",
    "czechav.com", "woodmancastingx.com", "dorcelclub.com", "private.com", "vivid.com",
    "hustler.com", "penthouse.com", "playboyplus.com", "metart.com", "sexart.com",
    "hegre.com", "suicidegirls.com", "femjoy.com", "ftvgirls.com", "passion-hd.com",
    "tiny4k.com", "lubed.com", "povd.com", "holed.com", "exotic4k.com",
    "nannyspy.com", "propertysex.com", "bang.com", "vrbangers.com", "sexlikereal.com",
    "vrporn.com", "czechvr.com", "wankzvr.com", "badoinkvr.com",
    "men.com", "seancody.com", "corbinfisher.com", "helixstudios.com", "belamionline.com",
    "lucasentertainment.com", "transangels.com", "grooby.com",

    // 3. Creator Platforms, Leak Vaults, Short-Form NSFW & Image Galleries
    "onlyfans.com", "fansly.com", "manyvids.com", "clips4sale.com", "loyalfans.com",
    "justfor.fans", "fancentro.com", "mym.fans", "admireme.vip", "pocketstars.com",
    "avnstars.com", "unfiltrd.com", "fanvue.com", "candfans.jp", "fantia.jp", "my.club",
    "coomer.su", "coomer.party", "coomer.st", "kemono.su", "kemono.party", "kemono.cr",
    "fapello.com", "fapello.su", "erome.com", "cyberdrop.me", "saint2.su",
    "bunkr.si", "bunkr.sk", "bunkr.la", "bunkr.ru", "bunkr.is", "bunkr.cr",
    "bunkr.black", "bunkr.red", "bunkr.ws", "bunkr.site", "bunkr.media", "bunkr.ph",
    "bunkr.pk", "bunkr.ps", "bunkr.fi", "bunkralbum.io",
    "simpcity.su", "simpcity.cr", "thothub.to", "thothub.lol", "thothub.ch", "thothub.org",
    "thotsbay.tv", "nsfw247.to", "leakedmodels.com", "thefappeningblog.com", "celebjihad.com",
    "aznude.com", "mrskin.com", "nudography.com", "ancensored.com",
    "camwhores.tv", "camwhoresbay.com", "recurbate.me", "recurbate.cc",
    "redgifs.com", "scrolller.com", "tik.porn", "tiktokporn.com", "faptok.com",
    "xfree.com", "pictoa.com", "imagefap.com", "luscious.net",

    // 4. Live Adult Cams, Adult Chat & Hookup Platforms
    "chaturbate.com", "stripchat.com", "stripchat.global", "bongacams.com", "livejasmin.com",
    "camsoda.com", "cam4.com", "myfreecams.com", "flirt4free.com", "streamate.com",
    "jerkmate.com", "imlive.com", "cams.com", "xlovecam.com", "amateur.tv",
    "cherry.tv", "sakuralive.com", "dirtyroulette.com", "flingster.com",
    "adultfriendfinder.com", "ashleymadison.com", "fetlife.com", "collarspace.com",
    "sniffies.com", "squirt.org", "fabswingers.com", "sdc.com",
    "skokka.com", "bedpage.com", "eros.com", "tryst.link", "slixa.com",
    "adultwork.com", "eurogirlsescort.com", "listcrawler.eu",

    // 5. Asian, JAV, Chinese & Indonesian/SEA 18+ Sites
    "missav.com", "missav.ws", "missav.ai", "missav.live", "123av.com",
    "jable.tv", "supjav.com", "netflav.com", "javhd.com", "javhd.today",
    "javmost.com", "javguru.com", "jav.guru", "javdb.com", "javlibrary.com",
    "javbus.com", "javfree.me", "javfinder.is", "javtiful.com", "javgg.net",
    "javct.net", "javdoe.tv", "javjunkies.com", "javtrailers.com", "jav321.com",
    "javsee.men", "onejav.com", "7mmtv.sx", "141jav.com", "javcl.com",
    "javfor.me", "javhub.net", "javmix.tv", "watchjavonline.com", "hpjav.tv",
    "av01.tv", "18jav.tv", "thisav.com", "avgle.com", "avjoy.me",
    "cableav.tv", "goodav17.com", "javplay.org", "javple.com", "javrank.com",
    "javsts.com", "javsub.co", "javtorrent.re", "r18.com", "tokyo-hot.com",
    "caribbeancom.com", "1pondo.tv", "heyzo.com", "pacopacomama.com", "10musume.com",
    "fc2ppv.cc", "fc2ppvdb.com", "91porn.com", "madou.club", "t66y.com",
    "51cg1.com", "koreanbj.club", "sukebei.nyaa.si",
    "nekopoi.care", "nekopoi.tv", "nekopoi.bid", "nekopoi.lol", "nekopoi.icu",
    "simontok.com", "minioppai.org", "hentaikuindo.net",
    "doujindesu.tv", "doujindesu.xxx", "doujindesu.uk", "sektedoujin.cc",
    "komikdewasa.online", "semprot.com", "ceritadewasa.id", "kingbokep.tv",
    "bokepindo.red", "lingbokep.com", "bokepsin.com", "bokepbox.org",
    "bokephub.org", "indobokep.me", "streamingbokep.tv", "nontonbokep.id",

    // 6. Hentai, Doujinshi, Rule34, Explicit Booru & 18+ Manhwa
    "hanime.tv", "hanime1.me", "hentaihaven.xxx", "hentaihaven.red", "hentaimama.io",
    "muchohentai.com", "hentaigasm.com", "hentaistream.com", "ohentai.org",
    "hentaiworld.tv", "underhentai.net", "watchhentai.net", "zhentube.com",
    "animeidhentai.com", "hstream.moe", "iwara.tv",
    "nhentai.net", "nhentai.to", "nhentai.xxx", "nhentai.io",
    "e-hentai.org", "exhentai.org", "ehwiki.org", "hitomi.la", "tsumino.com",
    "fakku.net", "pururin.to", "asmhentai.com", "imhentai.xxx", "hentaifox.com",
    "hentai2read.com", "hentairead.com", "hentaiera.com", "hentairox.com",
    "simply-hentai.com", "3hentai.net", "9hentai.to", "multporn.net",
    "allporncomic.com", "hdporncomics.com", "8muses.com", "erofus.com",
    "myreadingmanga.info", "anchira.to", "koharu.to", "wnacg.com",
    "18comic.vip", "18comic.org", "jmcomic.me", "picacomic.com",
    "manhwa18.com", "manhwa18.cc", "manhwa18.net", "manhwahentai.me",
    "hentaiwebtoon.com", "hiperdex.com", "toonily.com",
    "rule34.xxx", "rule34.paheal.net", "rule34.us", "rule34.world", "rule34.xyz",
    "rule34video.com", "r34.app", "gelbooru.com", "danbooru.donmai.us",
    "sankakucomplex.com", "yande.re", "konachan.com", "xbooru.com",
    "realbooru.com", "hypnohub.net", "tbib.org", "e621.net",

    // 7. Adult Fiction, 18+ Games & Explicit AI NSFW Generators
    "literotica.com", "storiesonline.net", "nifty.org", "asstr.org",
    "chyoa.com", "sexstories.com", "lushstories.com",
    "f95zone.to", "nutaku.net", "nutaku.com", "erogames.to",
    "lewdzone.com", "gamcore.com", "ulmf.org", "loverslab.com",
    "pornpen.ai", "seduced.ai", "promptchan.ai", "crushon.ai",
    "soulgen.net", "undress.app", "undress.love", "clothoff.io",
    "nudify.online", "deepnude.ca", "pornx.ai", "sugarlab.ai",
    "spicychat.ai", "nsfwcharacter.ai", "madeforporn.ai", "createporn.com", "aiporn.com"
  )

  /**
   * Distinctive 18+ brand second-level labels (SLDs). Catches rotating mirror TLDs & numbered
   * mirror clones automatically (e.g. missav789.xyz, bunkr.anytld, xhamster25.live, nekopoi.newtld)
   * without false-positiving normal dictionary words.
   */
  private val ADULT_BRAND_SLDS = setOf(
    "pornhub", "pornhubpremium", "xvideos", "xnxx", "xhamster", "xhamsterlive",
    "spankbang", "eporner", "hqporner", "daftsex", "sxyprn", "redtube", "youporn",
    "xtube", "thumbzilla", "porntrex", "tnaflix", "empflix", "youjizz", "jizzbunker",
    "drtuber", "sunporno", "pornhd", "pornpics", "brazzers", "bangbros", "realitykings",
    "naughtyamerica", "teamskeet", "faketaxi", "vrbangers", "sexlikereal",
    "onlyfans", "fansly", "manyvids", "clips4sale", "loyalfans", "fancentro",
    "coomer", "fapello", "erome", "bunkr", "bunkralbum", "simpcity", "thothub",
    "thotsbay", "redgifs", "camwhores", "camwhoresbay", "recurbate", "thefappeningblog",
    "chaturbate", "stripchat", "bongacams", "livejasmin", "camsoda", "myfreecams",
    "flirt4free", "jerkmate", "adultfriendfinder", "fetlife",
    "missav", "jable", "supjav", "netflav", "javhd", "javmost", "javguru",
    "javdb", "javlibrary", "javbus", "javtiful", "javfinder", "onejav", "thisav", "avgle",
    "nekopoi", "simontok", "minioppai", "hentaikuindo", "doujindesu", "sektedoujin",
    "semprot", "lingbokep", "bokepsin", "bokepindo", "indobokep", "kingbokep",
    "hanime", "hentaihaven", "hentaimama", "nhentai", "exhentai", "fakku",
    "pururin", "asmhentai", "imhentai", "hentaifox", "hentai2read", "hentairead",
    "multporn", "allporncomic", "hdporncomics", "8muses", "manhwa18", "manhwahentai",
    "rule34", "rule34video", "gelbooru", "sankakucomplex", "xbooru", "realbooru", "e621",
    "literotica", "f95zone", "nutaku", "loverslab", "pornpen", "promptchan", "clothoff"
  )

  /**
   * Explicit 18+ paths on multi-purpose platforms (keeps SFW parts of Reddit, 4chan, DMM usable).
   */
  private val ADULT_HOST_PATH_PREFIXES: Map<String, List<String>> = mapOf(
    "reddit.com" to listOf(
      "/r/nsfw", "/r/gonewild", "/r/realgirls", "/r/cumsluts", "/r/nsfwiama",
      "/r/nsfw_gif", "/r/nsfw_videos", "/r/milf", "/r/pawg", "/r/boobs",
      "/r/bigboobs", "/r/asiansgonewild", "/r/indiansgonewild", "/r/tiktoknsfw",
      "/r/celebsnsfw", "/r/jav", "/r/yiff", "/r/freeuse", "/r/legalteens",
      "/r/collegesluts", "/r/godpussy", "/r/slutsofsnapchat", "/r/randomactsofblowjob"
    ),
    "boards.4chan.org" to listOf(
      "/b", "/hc", "/s", "/hm", "/h", "/e", "/u", "/d", "/y", "/aco", "/gif", "/soc", "/r"
    ),
    "dmm.co.jp" to listOf(
      "/digital/videoa", "/digital/videoc", "/digital/anime", "/mono/dvd", "/live/chat"
    )
  )

  private val ADULT_HOST_KEYWORDS = listOf(
    "pornhub", "xvideos", "xnxx", "xhamster", "redtube", "youporn", "spankbang",
    "eporner", "hqporner", "porntrex", "brazzers", "bangbros", "chaturbate",
    "stripchat", "bongacams", "livejasmin", "onlyfans", "fansly", "hentai",
    "nhentai", "nekopoi", "simontok", "doujindesu", "rule34", "bokep", "missav",
    "javhd", "javmost", "javguru", "javdb", "javbus", "supjav", "netflav",
    "porno", "porn", "sexvideo", "xxxvideo", "sexcam", "camgirl", "camwhore",
    "fapello", "thothub", "redgifs", "ngentot", "colmek"
  )

  private val ADULT_URL_TOKENS = setOf(
    "porn", "porno", "pornhub", "xvideos", "xnxx", "xhamster", "redtube", "youporn",
    "spankbang", "eporner", "brazzers", "hentai", "nhentai", "nekopoi", "simontok",
    "doujindesu", "rule34", "bokep", "bokepindo", "chaturbate", "stripchat", "bongacams",
    "onlyfans", "fansly", "fapello", "coomer", "redgifs", "missav", "jable", "netflav",
    "javhd", "javdb", "javbus", "supjav", "hanime", "blowjob", "handjob", "footjob",
    "titjob", "creampie", "gangbang", "bukkake", "cuckold", "deepthroat", "doggystyle",
    "camwhore", "futanari", "ecchi", "doujinshi", "ahegao", "eroge", "nudify", "deepnude",
    "ngentot", "colmek", "memek", "kontol", "peju", "bugil", "mesum"
  )

  @Volatile
  private var cachedDynamicBrowsers: Set<String> = emptySet()

  @Volatile
  private var cachedDynamicBrowsersAtMs: Long = 0L

  fun isKnownBrowserPackage(packageName: String): Boolean {
    return BROWSER_URL_BAR_IDS.containsKey(packageName)
  }

  fun isBrowserPackage(context: Context, packageName: String): Boolean {
    if (BROWSER_URL_BAR_IDS.containsKey(packageName)) return true
    val now = System.currentTimeMillis()
    if (now - cachedDynamicBrowsersAtMs > 60_000L) {
      cachedDynamicBrowsersAtMs = now
      cachedDynamicBrowsers = discoverInstalledBrowsers(context)
    }
    return packageName in cachedDynamicBrowsers
  }

  private fun discoverInstalledBrowsers(context: Context): Set<String> {
    return try {
      val pm = context.packageManager
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com"))
        .addCategory(Intent.CATEGORY_BROWSABLE)
      val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        PackageManager.MATCH_ALL
      } else {
        0
      }
      val resolved = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        pm.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(flags.toLong()))
      } else {
        @Suppress("DEPRECATION")
        pm.queryIntentActivities(intent, flags)
      }
      resolved.mapNotNull { it.activityInfo?.packageName }.toSet()
    } catch (_: Exception) {
      emptySet()
    }
  }

  /**
   * Extracts the currently loaded URL/domain from the browser's unfocused address bar
   * using breadth-first traversal so deep page content never starves toolbar lookup.
   * Falls back to top/bottom bar URL-shaped EditText/TextView inspection for obscure browsers.
   */
  fun extractAddressBarUrl(packageName: String, rootNode: AccessibilityNodeInfo?): String? {
    if (rootNode == null) return null
    val knownIds = BROWSER_URL_BAR_IDS[packageName] ?: GENERIC_URL_ID_HINTS

    val rootRect = Rect()
    rootNode.getBoundsInScreen(rootRect)
    val screenHeight = rootRect.height().coerceAtLeast(1)
    val topBarMaxY = rootRect.top + (screenHeight * 0.22f).toInt()
    val bottomBarMinY = rootRect.top + (screenHeight * 0.78f).toInt()
    val nodeRect = Rect()

    var fallbackCandidate: String? = null

    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(rootNode to 0)
    var visited = 0
    val maxNodes = 260
    val maxDepth = 16

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++

      if (depth > 0 && !node.isVisibleToUser) continue

      val resId = node.viewIdResourceName?.lowercase() ?: ""
      if (resId.isNotEmpty()) {
        val matchesKnownId = knownIds.any { hint -> resId.endsWith(hint) || resId.contains(hint) }
        if (matchesKnownId) {
          // Do not block while user is actively typing in the address bar
          if (node.isFocused) return null
          val rawText = node.text?.toString()?.trim()
          if (!rawText.isNullOrBlank() && looksLikeUrlOrDomain(rawText)) {
            return rawText
          }
        }
      }

      // Generic fallback for niche/custom browsers (e.g. Zen, Helium, Titanium, Compose-based bars)
      if (fallbackCandidate == null && !node.isFocused) {
        val cls = node.className?.toString()?.lowercase() ?: ""
        if (cls.contains("edittext") || node.isClickable || cls.contains("textview")) {
          val rawText = node.text?.toString()?.trim()
          if (!rawText.isNullOrBlank() && looksLikeStrictWebUrl(rawText)) {
            node.getBoundsInScreen(nodeRect)
            if (nodeRect.top < topBarMaxY || nodeRect.top >= bottomBarMinY) {
              fallbackCandidate = rawText
            }
          }
        }
      }

      if (depth < maxDepth) {
        val count = node.childCount
        for (i in 0 until count) {
          val child = try {
            node.getChild(i)
          } catch (_: Exception) {
            null
          }
          if (child != null) {
            queue.addLast(child to (depth + 1))
          }
        }
      }
    }

    return fallbackCandidate
  }

  private fun looksLikeUrlOrDomain(text: String): Boolean {
    val lower = text.lowercase().trim()
    if (lower.contains(" ") || lower.length < 3) return false
    if (lower.startsWith("about:") || lower.startsWith("chrome://")) return false
    return lower.contains(".") || lower.startsWith("http://") || lower.startsWith("https://")
  }

  private fun looksLikeStrictWebUrl(text: String): Boolean {
    val lower = text.lowercase().trim()
    if (lower.length < 4 || lower.contains(" ")) return false
    if (lower.startsWith("about:") || lower.startsWith("chrome://")) return false
    if (!STRICT_URL_REGEX.matches(lower)) return false

    val (host, _) = normalizeHostAndPath(lower)
    val tld = host.substringAfterLast('.', "")
    return TLD_ONLY_REGEX.matches(tld)
  }

  private data class NormalizedUrlParts(
    val host: String,
    val path: String,
    val query: String
  )

  private fun normalizeParts(rawUrlOrPattern: String): NormalizedUrlParts {
    var clean = rawUrlOrPattern.trim().lowercase()
    clean = clean.removePrefix("https://").removePrefix("http://")
    clean = clean.substringBefore("#")

    val query = clean.substringAfter("?", "")
    val base = clean.substringBefore("?")

    val slashIdx = base.indexOf('/')
    val rawHost = if (slashIdx >= 0) base.substring(0, slashIdx) else base
    val rawPath = if (slashIdx >= 0) base.substring(slashIdx) else ""

    val host = rawHost
      .substringBefore(":")
      .removePrefix("www.")
      .removePrefix("m.")
      .removePrefix("mobile.")
      .trimEnd('.')

    val path = rawPath.trimEnd('/')
    return NormalizedUrlParts(host = host, path = path, query = query)
  }

  /**
   * Normalizes a URL or pattern into (host, path) without scheme or "www."/"m." prefixes.
   */
  fun normalizeHostAndPath(rawUrlOrPattern: String): Pair<String, String> {
    val parts = normalizeParts(rawUrlOrPattern)
    return parts.host to parts.path
  }

  fun matchesPattern(
    loadedUrl: String,
    rulePattern: String,
    matchType: String = "domain"
  ): Boolean {
    val loaded = normalizeParts(loadedUrl)
    val rule = normalizeParts(rulePattern)
    if (loaded.host.isEmpty() || rule.host.isEmpty()) return false

    return when (matchType) {
      "exact" -> {
        if (loaded.host != rule.host) return false
        if (loaded.path != rule.path) return false
        if (rule.query.isNotEmpty() && loaded.query != rule.query) return false
        true
      }
      "starting" -> {
        val hostMatches = loaded.host == rule.host || loaded.host.endsWith(".${rule.host}")
        if (!hostMatches) return false
        if (rule.path.isEmpty()) {
          return rule.query.isEmpty() || loaded.query.startsWith(rule.query)
        }
        if (rule.query.isEmpty()) {
          loaded.path == rule.path || loaded.path.startsWith("${rule.path}/")
        } else {
          loaded.path == rule.path && loaded.query.startsWith(rule.query)
        }
      }
      else -> {
        val hostMatches = loaded.host == rule.host || loaded.host.endsWith(".${rule.host}")
        if (!hostMatches) return false
        if (rule.path.isEmpty()) return true
        loaded.path == rule.path || loaded.path.startsWith("${rule.path}/")
      }
    }
  }

  /**
   * Prevents users from bypassing native app Short-Feed shields via mobile browser URLs
   * when a Short-Feed platform is set to full block mode (or during Quick Focus / Schedule).
   */
  fun matchBrowserShortFeedPlatform(loadedUrl: String): String? {
    return when {
      matchesPattern(loadedUrl, "youtube.com/shorts", "starting") -> ShortFeedDetector.PLATFORM_YOUTUBE_SHORTS
      matchesPattern(loadedUrl, "instagram.com/reels", "starting") ||
        matchesPattern(loadedUrl, "instagram.com/reel", "starting") -> ShortFeedDetector.PLATFORM_INSTAGRAM_REELS
      matchesPattern(loadedUrl, "tiktok.com", "domain") -> ShortFeedDetector.PLATFORM_TIKTOK
      matchesPattern(loadedUrl, "douyin.com", "domain") -> ShortFeedDetector.PLATFORM_DOUYIN
      matchesPattern(loadedUrl, "facebook.com/reel", "starting") ||
        matchesPattern(loadedUrl, "facebook.com/reels", "starting") -> ShortFeedDetector.PLATFORM_FACEBOOK_REELS
      matchesPattern(loadedUrl, "x.com/i/videos", "starting") ||
        matchesPattern(loadedUrl, "x.com/explore/tabs/video", "starting") ||
        matchesPattern(loadedUrl, "twitter.com/i/videos", "starting") -> ShortFeedDetector.PLATFORM_X_REELS
      else -> null
    }
  }

  private fun matchesAdultRootDomain(host: String): Boolean {
    var cursor = host
    while (true) {
      if (cursor in ADULT_ROOT_DOMAINS) return true
      val dotIdx = cursor.indexOf('.')
      if (dotIdx < 0) return false
      cursor = cursor.substring(dotIdx + 1)
    }
  }

  private fun matchesAdultBrandSld(host: String): Boolean {
    val labels = host.split('.')
    if (labels.size < 2) return false
    // Inspect all labels except the final TLD
    for (i in 0 until labels.size - 1) {
      val lbl = labels[i]
      if (lbl.length < 4) continue
      if (lbl in ADULT_BRAND_SLDS) return true
      val strippedDigits = lbl.trimEnd { it.isDigit() }
      if (strippedDigits.length >= 4 && strippedDigits in ADULT_BRAND_SLDS) {
        return true
      }
    }
    return false
  }

  private fun matchesAdultHostPathPrefix(host: String, path: String): Boolean {
    if (path.isEmpty()) return false
    for ((targetHost, prefixes) in ADULT_HOST_PATH_PREFIXES) {
      if (host == targetHost || host.endsWith(".$targetHost")) {
        if (prefixes.any { prefix -> path == prefix || path.startsWith("$prefix/") }) {
          return true
        }
      }
    }
    return false
  }

  /**
   * 100% offline adult/NSFW website & search-query classifier with strict boundary matching
   * to avoid false positives on educational, news, or developer sites.
   */
  fun isAdultUrl(loadedUrl: String): Boolean {
    val parts = normalizeParts(loadedUrl)
    val host = parts.host
    if (host.isEmpty()) return false

    // 1. Dedicated Adult TLDs (.xxx, .porn, .adult, .sex)
    if (ADULT_TLDS.any { host.endsWith(it) }) return true

    // 2. O(1) Dot-boundary Root Domain Lookup (350+ global & regional 18+ sites + subdomains)
    if (matchesAdultRootDomain(host)) return true

    // 3. Brand SLD Lookup (catches rotating mirror TLDs & numbered clones like missav789.xyz)
    if (matchesAdultBrandSld(host)) return true

    // 4. High-specificity Host Substrings
    if (ADULT_HOST_KEYWORDS.any { kw -> host.contains(kw) }) return true

    // 5. Explicit 18+ Sub-paths on Multi-Purpose Platforms (Reddit NSFW, 4chan NSFW boards, DMM R18)
    if (matchesAdultHostPathPrefix(host, parts.path)) return true

    // 6. URL-Decoded Path & Search Query Word-Boundary Tokens
    val rawTail = "${parts.path} ${parts.query}".replace("+", " ")
    if (rawTail.isBlank()) return false
    val decodedTail = try {
      Uri.decode(rawTail).lowercase()
    } catch (_: Exception) {
      rawTail.lowercase()
    }

    val tokens = decodedTail.split(NON_ALNUM_REGEX)
    return tokens.any { token -> token.isNotEmpty() && token in ADULT_URL_TOKENS }
  }
}
