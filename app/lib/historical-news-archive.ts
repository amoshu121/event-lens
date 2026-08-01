export type ArchivedHeadline = {
  date: string;
  title: string;
  source: string;
  url: string;
};

export const HISTORICAL_NEWS_ARCHIVE: Record<string, ArchivedHeadline[]> = {
  "AAPL": [
    {
      "date": "2026-06-25",
      "title": "AAPL Stock Drops 6% After Apple Passes AI-Driven Chip Costs to Consumers",
      "source": "Yahoo Finance",
      "url": "https://news.google.com/rss/articles/CBMikwFBVV95cUxQOFdmc1FYZDB0elNEOXYwQlZBVklVZEZjcXRnUXJVdVNPSnhsU1l6eEp5UnVwZjBaWU5jMmxQcG01N0o2ZFRQRDBfRnRXbF9ncVFvMWpxc3RydG5sMVVlb0lOdDBtdmNjUHUyYlRuUXB6MWloMW04QTlLX2ZZQVdmejhTM1FVSGFhTTFQamk0WXl4RmM?oc=5"
    },
    {
      "date": "2025-09-22",
      "title": "Apple's stock turns positive for the year after iPhone 17 launch",
      "source": "CNBC",
      "url": "https://news.google.com/rss/articles/CBMingFBVV95cUxOM0RwYXNtSmxMM1BRTDNMbTRselpqOU1BaXRUVk1xODR5bURvVWpveVFUdmt6TXFodU5rZ2xrbnJHc2pxamE2ZzNiT3VlTERQMkRCU0hueXdFaVdtdHBlSFp2SFZ5X01vR0l1UVBPcTZVczBHeGg4TFNtNVVIRjhBWWhCclBDRmVzQjRDbTFvTU13d3JNd09TZWVFY0Q0QdIBowFBVV95cUxOVndlN2VTejB2eVhQcFRxNFBWOENQb2FxZHg0V2xBRGM1ODZMR0NTTVprQXZQYjQzWkU2NTU0UEotVjd3VzNDd2Z6Z01uMGExTERkdnJlUGhkZW1rNzh1cUFTY3FqVm5fUlFxcnNndUZ2SUQxdnIzbE5nWEswcDhVNkpsRjMzQkFDUFhDRkZrT3E2MHJTZWdjMGNmY2dlX0NLM0xZ?oc=5"
    },
    {
      "date": "2026-06-25",
      "title": "Apple (AAPL) Stock Trades Down, Here Is Why",
      "source": "Yahoo Finance",
      "url": "https://news.google.com/rss/articles/CBMimAFBVV95cUxPcEt6LWdTaFF5cVhXWlpOWmYxdXR1Y1FOeXdpc3ZvZ3JYaG9UOGVKOHhZR29hTmY2ejNNSGlVUUYzeEZYZlptNGtoaVRzdE5aTnlqVVY4ZkFqdWVNRWpsck96MmhUTExpU2JxN013SWZERER2MWkwMldSVTNWUDBaTGFiOXZxZ1JYSmhBQXZjYVA4Q3h4ZXJVeA?oc=5"
    },
    {
      "date": "2026-05-01",
      "title": "Apple's stock gains as company execs cite iPhone, Mac demand in boosting guidance",
      "source": "CNBC",
      "url": "https://news.google.com/rss/articles/CBMikAFBVV95cUxPSWNaNTh3anE5RnNJNXRSLUxjcmphV3k3aFZwMUNhUEh3dXVBMWVaZWQ2RU94clJkZWFhaUdNM21jU1g2WEpySWFUcFpyWmZmcUdSOVVTRkdlS0NDMXZvX0lJMFZpT3pLY05ZSU03NmVtMFFsVjNpTnppS0RRLW85bVVHc0FQUFZfc0U4V0plRkbSAZYBQVVfeXFMUHhmVGx4azFDcTRwSlJrSTNEODVHVzV5VEt3aXpEUk5GWEVHc3AyQWU5WkVMaEF5QXZrR1lFeWEwTXVyVko1Z3VEdERzNU11QWF2R1hTaHdYeV9TSlFUSFg4cWdkMnprMk1XemFjTVZLbl9DOHRuT1hoYk5WTWEwbmtKS215Z1JIZHE2VDQzWUJQV3k2NVF3?oc=5"
    },
    {
      "date": "2026-05-01",
      "title": "Apple stock rises after Q2 earnings top estimates on strong iPhone, China sales",
      "source": "Yahoo Finance",
      "url": "https://news.google.com/rss/articles/CBMiwgFBVV95cUxOU0UtQ09YRHc3amdscHIzUnF6NExzbEp0aU5XTEQ5aE04bWlHcFZVWm05OGgzOWJRU1B3cDVkOU1CZHNnbDQ5cE52c1pHa0Vzb3diRF9mRjdJZ1FoUVcwNzRlUHhQamFtQ1pRMlFncTZVVG45aEUxRGJER0h0LXMzbTJsS0RoTWp4Y0NVcnh2c0ZtQVVhaFc1dXpFdlBPOVB1TVlXelEybFJqeTQ0Y1ZjNXVtM2hTQkFOVUN0SjE3MzBrQQ?oc=5"
    },
    {
      "date": "2026-02-12",
      "title": "Apple's stock has worst day since April as iPhone maker faces FTC scrutiny, reports of Siri delay",
      "source": "CNBC",
      "url": "https://news.google.com/rss/articles/CBMidkFVX3lxTE1KOC14WVk4REFPRll5WE9DbmRsN1o5bUZKSUZyaDdCdnRBOU45bmVudEp3ekJLMUpYeDI1ZUhjQ0VBaFJyLW4tcEFmM1hLZTJHWXRSYXQwNEE3RzBRbThybHpqWGVfc0xFNGQxYkZkNTF2VWtRV2fSAXtBVV95cUxPSzNoMldrMjluS3RJeEhHZlRqZXRsR0ZhMXh4aVlwaC14Z0RTTmJPTjYzMGhvM3BsNFg4cE9Bb0NpYUN0RjZuVndXWXhtSVJSeHY0ZGR4RkMwRG5QcHpFTzJRQXRNM0JrYWVYZm1rRW5EcTFXQ1BydmlucGM?oc=5"
    },
    {
      "date": "2026-02-12",
      "title": "Why Apple saw its worst trading day since April",
      "source": "CNBC",
      "url": "https://news.google.com/rss/articles/CBMilAFBVV95cUxNZVdsTGRhcVNVd25DOExPUHgzYTNnckZHZHYyQVF0M0Y1elhxaHVPa1AxWDBoUlVYNlBHOG1FQ2ZlUWc2Si1xYkxGZnZhLVE1WUNRWDZuUHBfOGM4cHJyWkZpaDgwcXpBbUI2bEkwUkJwSHRUdXhUeXZKbVpOaktnTDIzeF9XMkE4cnVoWXNVWDEtbks3?oc=5"
    },
    {
      "date": "2026-06-08",
      "title": "Apple WWDC 2026: AAPL Stock Slips As Lack Of Launch Deadline For Siri AI Spooks Retail Investors",
      "source": "Yahoo Finance",
      "url": "https://news.google.com/rss/articles/CBMilgFBVV95cUxQMkh1LVpqM3JYdG5Vd0NiSVZjTHRpaUVIR24ycjVxOVRnaU5GWTd1YlhqYVdRVFhMODZHZ195QzRpcE5NZ2FPWUZSWEVGUjVvd2pZNUdJOVRhSlVJeE85UGstc2RwVWtVS0phODJRZUFzV1RiYWZRRlY0bUlncTlYMW4wZ1k1YmcxR1FVM3hxRnFCVHREQnc?oc=5"
    }
  ],
  "NVDA": [
    {
      "date": "2026-05-14",
      "title": "Ahead of Earnings, Is Nvidia Stock a Buy, a Sell, or Fairly Valued?",
      "source": "Morningstar",
      "url": "https://news.google.com/rss/articles/CBMipAFBVV95cUxONlV1Nmx0aHkxYi1ncmZlU29HOWMxdkZCMEJpUm5ZUEM0eTlBXzdRWkJ5OHFiZ3BoQXN4VDNmNEhSSzVkZ3FFcnlMbVVUR2ZQMG5FRE9WeExGMEpNRnJlaExYUFFNeGFtYWtjRzlVS1RhNXNidUFnb2IxRmpEWEpSNWhjZlFnLXBkd3NBdER5YWthWWdRVnVRYzhLTHluZ3AyZklrTQ?oc=5"
    },
    {
      "date": "2026-05-14",
      "title": "As Nvidia Stock Hits New Highs, Is It Too Late to Buy?",
      "source": "Yahoo Finance",
      "url": "https://news.google.com/rss/articles/CBMilwFBVV95cUxPRWR6WVIyd01zdVB0NFJCanpFa1pvY0NJeDhLT05iVFV2ejhoNzVYaTgxV1lReFRBenRucGxKeVNnTTg2aE04alhkcXNlZ2tRX3NTV1p0OHR3WnJHUExRa1B0UldnTGdnaUFVZnNEbzRXQnVQb2ttU0Y3QV80cW9ld1pWMlB5ak5NTmctMW5HVTlpcElWajU4?oc=5"
    },
    {
      "date": "2025-10-29",
      "title": "Nvidia's stock market value nears record $5 trillion",
      "source": "Reuters",
      "url": "https://news.google.com/rss/articles/CBMiqAFBVV95cUxPVHY2TThhWU9ubHZxaDV4NkRzWnRLVENBSTFIMUxfSG5iaEIwVFlkYjN2LXpzNFNBaF83M05UdjVwV3dFNVZ6Vk9xZWhTYXF1bmRtMHR1LTBsWElPZUkzZ3YxRHVSZXpRc3VPZG1xX3ZKWkkzck1PTm5tYjZGRmVNYXB4ZERoQlY1NnBVNUJveGxBcFZJS211MzRwMUptZDVGMldQbXRsRHo?oc=5"
    },
    {
      "date": "2025-10-29",
      "title": "Nvidia becomes first company to reach $5 trillion valuation, fueled by AI boom",
      "source": "CNBC",
      "url": "https://news.google.com/rss/articles/CBMipgFBVV95cUxPUndXRjRBMnJFc3Q4VWFfVjREREtNRE9sbG1DQ1RhamxaUUx0NTZNMl95aXhXazdQUTJFY2hJaDNESERqUEtBWUVvX1hWMUdYcjFFVmVNLUVpOUhJS3RuWXNiNW5QY3dESXY1Y2dmQkRSR2NQWW9BTktQLWhwSHpING1HaDNhNUNhdS1vZWFXSDhtLThNZkw2OTVFekhaNmlsUGVfUHhn0gGrAUFVX3lxTE8xSXN0OUN1eWJyUS0td2JOb0ZjcEpoOWE3T1hJZ01Db016ak43RVhDdzNPc2V3Q2NNcWpjRDVvT1AtUG45R3pfY0JNTVZwbHdpRUpmb2k2OWZOd3FHSnpCUURRMzRsY0lCVnZtT2lLTURRcUtNM3EycTh5QkJJRC0tMjUxdk5mcTZfRzd2eEhXYW1GMDQtWk85N2VkaWxTZFBsRS1ZRV9Xbk1aYw?oc=5"
    },
    {
      "date": "2026-07-10",
      "title": "Prediction: Nvidia Stock Will Hit a New High by 2027. Here’s The Target",
      "source": "Yahoo Finance",
      "url": "https://news.google.com/rss/articles/CBMingFBVV95cUxNWmItWVhCQXpzemdmajRMV2pvM1ZYVnFQcU9YLU11ZWVpTEJfZkd0RDBaRFBwQklzLXJNakM2YTlRMF9EQjN2XzNYQ25Ga2Q3c3hVM1VSa2ctZ0MtNGxoVjhzc3dvYWlUUWZjZlVSOWg3eTdlNHNGQ2dEcVkwb0RtbkdnZ1VXUl8ySHNkSXMtbnZyUzBXVkpQV0w4VEU5UQ?oc=5"
    },
    {
      "date": "2026-07-08",
      "title": "Bank of America Affirms Why NVIDIA Corp. (NVDA) is a Top AI Stock on Wall Street Radar",
      "source": "Yahoo Finance",
      "url": "https://news.google.com/rss/articles/CBMimwFBVV95cUxPTkJUUFIwbm81X0J5RzhRck5DZ09Dc3hWNm0yOVFFTGRIdmg3aXJFYTJSRnNZVHdmektCNE9SU2tSMHpJUG1zY3BMNmt4VW1VTUgwV2haUFhGN1l5b3A3bnhxaTF5aE9OdFRpb3YzLW1YODJkbnhTMGx5dkVYQjZmUF9zS1BOWkFDUUVhZVVGVFFFZVhnYXhrdjRrWQ?oc=5"
    },
    {
      "date": "2026-04-29",
      "title": "NVIDIA Sets Conference Call for First-Quarter Financial Results",
      "source": "NVIDIA Newsroom",
      "url": "https://news.google.com/rss/articles/CBMiqgFBVV95cUxORjRhNm1Kd0loR1FMMG9VT2t2OUFGdFYycXJRQjM4d3Jjc3RjdHU3MzNrQ3QwQTFnREUtZm9WaUNOQlROSk5WQkY4YUpoZUl2QzZsVWJjYmM5V25oM1l2X3Q2NEZ6Y0JJUFlma0FwbnR0S0ZBaFdzYi1RbHB6U005b2hTWVBGNFU0TGNGZDRjTzFiU1RmQkFmTVVWdTlraWI0QWd4ZFVTQnR0QQ?oc=5"
    },
    {
      "date": "2025-12-19",
      "title": "Why Betting Against Nvidia in the AI Arms Race Could Be a Mistake",
      "source": "Morningstar",
      "url": "https://news.google.com/rss/articles/CBMiogFBVV95cUxQN0dQQ0FsMEt2c2VuTXFXMTdibkJINGZ0QjlTaGxlSFY5aVlfdE1MLU5CRmF2UjFraERsdGNHQTVicUs2WUFyU3l4RXpFSEdIRGlFQUJEOU1WZHZVRjJ6ZWdSZnpnSzByS29PLXVsbGYtRFhvNFNHQVVzZlFlbEswd2VJaG0zVFRBVXo5NGFoNmNieVJDcDNpZFZzS2VNZ3Fla2c?oc=5"
    }
  ],
  "MSFT": [
    {
      "date": "2026-01-29",
      "title": "Microsoft Shares Dive as Data-Center Spending Overshadows Earnings Surge",
      "source": "WSJ",
      "url": "https://news.google.com/rss/articles/CBMikwFBVV95cUxOT1NBVk9wSmIwalczdHgwSnJrZnhBdHExN3Q3QXQzTVdESFVpcFhZYTFUcy0ycTg2VlY1eWhodWFkZVRwLXg1TzBlNGg2eWRCZTBoVzU3WmdtWnZ0MTExYWhnWHkxeUdRdzhqa2lZQmljcmtZX3NOdWJjRU5iQ2dqU3lCZEpiV2o3S2J1VVdKNHBmTUk?oc=5"
    },
    {
      "date": "2026-01-29",
      "title": "Microsoft lost $357 billion in market cap as stock plunged most since 2020",
      "source": "CNBC",
      "url": "https://news.google.com/rss/articles/CBMidEFVX3lxTE5LS01nLUZ6WHlXMTI1Qm9TdUdRV0xFdnZvcW9IQ3o2aXNuZlc0RndYNnoxd0s0RUZGU0JfWFM2OHpLSUNvLTlrcDBlT2ptYVMwbVFTSm9VUDBfcENIZllIczE0aVkwekxsaFU3bTR0VEpfSTlL0gF6QVVfeXFMUFZ5RU5oQ2VTUEc4dWxVdFZYVE44R1dvLUxzM2x6X1d0aGpDakt4elpIR1ZxZ3JGb1FldllDWmczTGxkNHVVOTRuenJqYjhoRnR3Vk9oZnpXeHpvY1prVFl2dEg2THBza3RSeGhUMmI4MXRjeTFtbENlRGc?oc=5"
    },
    {
      "date": "2026-05-29",
      "title": "Microsoft Stock Might Be the New “Big Steal” of the Mag 7",
      "source": "Yahoo Finance",
      "url": "https://news.google.com/rss/articles/CBMinAFBVV95cUxOYURpQlo1d0piVGtORVV4T2lqaW5DTk9ZY3IxTnhvWjV1M1ZrMmxtUVlDZmotVDZQZnc0aF9kREpiejFONmlMQTlQclotbU1JRU9QU1ZhZFZaNG01cncyMWFhMTFjMzhWcHNSdDdWOERIQU04emtaNmRrU2hSNWxuN21scm1Jc2pnbjhTWnU1WDVXMFVUYWZvaFZ0aW8?oc=5"
    },
    {
      "date": "2026-05-29",
      "title": "Buy Or Sell Microsoft Stock At $425?",
      "source": "Trefis",
      "url": "https://news.google.com/rss/articles/CBMimwFBVV95cUxOZ3pTd0VLNVFFeUExS1p5TGsxWVphM1dDWTVIVU1WOGpnRVFYazVkVV8xTVRLTktULWhmY3VaYzAtUm1xRDdkamNUbWZxZHhXY2J1T094bUZZOEJrbk43X0ZuVjBIaFRHM2REeFFVQkFCUWg0QVpqUWdHNG5RSTg5Tlk5U19MVHh4TGdIdmYxeDBDQnRrOHRIeDlnSQ?oc=5"
    },
    {
      "date": "2026-07-30",
      "title": "MSFT Stock Soars After Results: CFO Dismisses AI Overcapacity Narrative, Says Can Rein In Spending If Demand Changes",
      "source": "Yahoo Finance",
      "url": "https://news.google.com/rss/articles/CBMimAFBVV95cUxQd1lQbGU0c282cjFCRk01WFd5M1MtUkoxRjVNMi1BOW1MZWVfTUhldUlTNkdVZFFHSmduVTlVb3FiSEpGNmt6RUNwRm1PZXh0UmJWS3gyUGF5TXoydWF2RDFTazA1clRkWDRtR2ZDdEdVUUNFREpmRXNXcWNJd0QwdGZyTDZRTE5QQ0JDaXhNQXZ1eU90RDVOUw?oc=5"
    },
    {
      "date": "2026-07-23",
      "title": "Microsoft Earnings Preview: Get Ready for Soaring AI Spending to Sink MSFT Stock",
      "source": "Barchart.com",
      "url": "https://news.google.com/rss/articles/CBMiwAFBVV95cUxPZW9QbjlTUlVpemFPbWRUZTNrVUJ1WUN0NnVjcDRSUkFXVGlYbHZ0ZE1lcFV0ZXZqSmhxZmRrY1gteWF4SWQyUHF4MXRyay1KcWw3OG42VWRwZ2J4ekllUmdqay1ydFp0MENlYWtIUjUta2F0aldkSW56ZXNKVjhJc2hZMFp0S1U4WmNHMUVtNmVGMFl3cG9IZGJULTVOVjB1SlQybUpJTGdUT2RDZng4dHBFSEVLcFE0UHIzQ1BsdTQ?oc=5"
    },
    {
      "date": "2025-10-29",
      "title": "Microsoft stock drops on forecast for increased spending growth this year",
      "source": "CNBC",
      "url": "https://news.google.com/rss/articles/CBMigAFBVV95cUxQTU00OHV5di1uZTdRa0NrOFJTZG5Yb0l6LUM0c3N6TFJoemhHOFQtSUM5VkZnSnE3NnA0QTRsb1k4Z0dBV092VmtBem1LajdndmRaTUwtNHltQjExMlVseW83bkFqNUlIZG9UUjA5eEtnUTNnZmpHTHFyXzBJZGhvX9IBhgFBVV95cUxOYUNkNHFjb3lKejE1YjNzU3hFRl9wb2h1VG13Mi1DZ0lRV2tab1lwUVV4dlVwYjdudl9VZzNfYldpVEdUSWtoNmUtS2g1ZVhtV1ZGaE5lU1RLZGpqbHVkOWJBcGNkNmJoU2daMkk2dG9JYTRvbGpmS0VlWGtNbmFqZGF4N2lHQQ?oc=5"
    },
    {
      "date": "2026-02-01",
      "title": "Microsoft’s historic plunge: Why the company lost $357 billion in value despite strong results",
      "source": "GeekWire",
      "url": "https://news.google.com/rss/articles/CBMivwFBVV95cUxPanFqeVUzUXlYYmNwRGNNVEVvd1NaZHpKTlA4c3FLRGMtUHQ0N3FjRjN4b29yTm8tV3pYOV8wa0lTRnE1MUNzR3ZmSEtvcjRubkxBaldOS0NYY3JCWGI2WFlqdDE0b1BhdkJmTHVzVnVtUE95dTJWV1RBdDB4c3VreDlDX3RITXphSU95Z1JkZWNzaUJfN0NQOEIzY2xsWDdrS1VnSVUwX2VqTEExOXhxczJ4MG9raVlvVi1BLW5XUQ?oc=5"
    }
  ],
  "TSLA": [
    {
      "date": "2026-07-23",
      "title": "Tesla, Alphabet lose hundreds of billions in value in post-earnings stock plunge",
      "source": "CNBC",
      "url": "https://news.google.com/rss/articles/CBMif0FVX3lxTE9OYTJ6UVVqeUZ4Y041NlUtOUdGbkVlRkdCZVlVQWI5WXBqaWpITFpYcUxFNjdaWHFwbG5MU25seGtDS0M5YW42aHBUXzJhSGI2Z0UybWt4Z2o1U1JSNHpnY3BDcnNyeTVDOWNmMFRYZFdKekQyVVBVNUo3eW8wN2vSAYQBQVVfeXFMUDRiSjU2XzJhdG91Q1RDOEppaldaeXFvbGxLZkN6cEZfdFRnYW5hdEY3akpzUXg1aXNHN3F0ZFpDb21CZ0VSa21ZUjhNTGczRU02a0VWX240YU80SXhaeVZHRDJzejZKeVZ6dDJsbGtfWkowMGF1Z3VnYTFqb2dPamcyMGpp?oc=5"
    },
    {
      "date": "2026-07-23",
      "title": "Tesla Stock Tumbles After Big Earnings Miss",
      "source": "Investopedia",
      "url": "https://news.google.com/rss/articles/CBMijwFBVV95cUxNRHJGVmh5QUNOcjlYN0xCQWpObVRhdXJ6a1FaOGRlWkVUd1hOcGMxNTA5ajFPYWdHQkVzaVM0R01BOHkxelQ3WmtjbTdvTFJLeXBVSURUeU41LTR5Yjdocl85bmxFU0MtM241LUFvWmhxNkItWkJLWkZPd2p1YkQ4ckloUXR3cVFNT2tTSTR5MA?oc=5"
    },
    {
      "date": "2026-04-15",
      "title": "Tesla stock adds nearly 8% as Elon Musk touts chip progress",
      "source": "CNBC",
      "url": "https://news.google.com/rss/articles/CBMijwFBVV95cUxPeDV2YmsxWDNQaVdiUjkxWXI2bVBqaTZGdXUxLWJQX00yNGhHUjJTWDExZW1yMDdYUDZsMlB2djktcDNmZnVRUHpROTZ6Q19rMkRrR1pDMUlNbUtfTU54YnJPNWZEdUxlWWJaRTdERW56M1Vrc0hhdVhpc1pKei1qckxZcUEtQWVXWWZlb2dUa9IBlAFBVV95cUxOb19aOEFjQng2YlNVN1JsVmpsVlpTVmxOOGY0eVAwX095TFEwSzFwYjM3MEVLSV8xMnZkOUwwQTdubC1zc3l6alNLVVBtY3JlNDkzS0FQWWFVd21ZcVpxN09PZjMzajBRdnNVVFlRNHFSY3ViWkNXdXd0Q2U5RmpZejYxaEFlWWItekd2RE1iSkxWd2M5?oc=5"
    },
    {
      "date": "2026-02-04",
      "title": "Forget valuations, Tesla stock is still a generational opportunity: Nancy Tengler",
      "source": "CNBC",
      "url": "https://news.google.com/rss/articles/CBMipwFBVV95cUxNNWh4X28wR1BQMTJDNDNDUjRpQ3JSdlU5bjlweTJaRlB4QmlpZ1ZtN2FCRUkyOUY4UzB1Tmo2clBJZU9pQ2QyVHpkRmhZU1FQeGdXV0V3LWh3THU1WnZMMGd2clRaRkxVZ1piS3pjNko0ckVnRkpxMktVWTd5Q0tMSERUdUlNWkpMeUpkaUdPdlpTOHduV2FOd2lvRFhSNGk2eWZ3VlFDZw?oc=5"
    },
    {
      "date": "2025-11-06",
      "title": "Tesla shareholders approve Elon Musk's trillion-dollar pay package",
      "source": "NPR",
      "url": "https://news.google.com/rss/articles/CBMimgFBVV95cUxPZUpiVlQ0U0I1dW5ZcDJuZVI3N2ZaOE16YVQ4RWMtOWVES2JjdF80SUNFMklmZUlXeUp2VDJpUkxvMlZibWFBWWZoODk2Q19sUVVGLU5GamJCdm5Oa0hoM2NNMzFIcHA1SjFFLTZkaGo3eDdxeTVITFVsT2FnZ2JoZlRSNzNIQWFydE00a1JsTURmNzUyeVlMWjhn?oc=5"
    },
    {
      "date": "2025-11-06",
      "title": "Elon Musk's $1 trillion Tesla pay plan wins shareholder approval",
      "source": "Reuters",
      "url": "https://news.google.com/rss/articles/CBMiswFBVV95cUxNcEotRWZTckxVc3JYQjBNV0JDYW1IV2lwQUkzTzVSX1NRbURhZ2Y2S05xRWVfNENFWEY2T0tOZGxhZ0NTZVNUNDN3UkpYVjJGQk5NaGZZcDZENm5fdEhSMkpaWm1TUG1GTFdYX0lZUGxLVDRjOEp5dTIwejJqTlo2TXlpOG8zQk9WSUVRN1ljTDlCOFVvTTdCY09ucmpFSVBBdHJBTE1tamVPX1dudWxqbzNrbw?oc=5"
    },
    {
      "date": "2026-07-02",
      "title": "Why Did Tesla’s Stock Drop 7% Despite a Record Delivery Quarter?",
      "source": "Yahoo Finance",
      "url": "https://news.google.com/rss/articles/CBMikwFBVV95cUxQdmFVNFNQZXlyQ0diT25iMVZaY1dfb21xcm84b0djZDYzMko5UTllSEJickZUeGQtQ3d1Zzc2RTFDVTh3V1AzV3pla3FFRzVtaHpmVGdUeWRZSUpPWkw2R00xUG1XWGtzRWRDUXQ5d2o3TnA1S25aYTFLYTNwMmhXVXpVSVFGRGRGbTFxUzF5bTI3d2s?oc=5"
    },
    {
      "date": "2025-09-15",
      "title": "Tesla's stock erases loss for the year, soaring 85% from April low",
      "source": "CNBC",
      "url": "https://news.google.com/rss/articles/CBMiqwFBVV95cUxPZDJFRTI5Z2lFOWVOeDY2M2I1MTdJdElfQ2hteVlJZlF5LW94NHVQV1NSTU40cWgtLXRTQWhUekNXcGFocDRWTDJXOUk0MlNKSjNiNzBmd3pNM1lyZC1rUV83UDBNUUlBN1F5S0s5c3p4THZ1NHNhZS1KWDMzNjliS1ZjWld0WWljX3lTeEEyWWhJaktGYlpOVzdLbU9JZ3I1VUdZLVd3ckZzTDTSAbABQVVfeXFMTTBvRzUxQVduSTFXSnVaOS1tRG5LMS1xeDl3ZFp6b1ltR0tqM2NQd2stZ01JeEVMRHFLLTlrdGVYaHk2MVE5MEpjUXFXQVhORnkwSGpfWUcwNW9IcG1jbHlHUGxSeG5XOTNRUUc1bVAtRHEyMndJR3gyQVRFQnlFeUdrSDQ5TzdRN0tVNUgxR2xyM2N2TndUNk9BR0R6RDZRQW0tZ3F4c2N1OGU2c09mRzQ?oc=5"
    }
  ],
  "JPM": [
    {
      "date": "2026-01-13",
      "title": "JPMorgan Chase tops estimates as trading revenue exceeds expectations",
      "source": "CNBC",
      "url": "https://news.google.com/rss/articles/CBMisgFBVV95cUxObmI0d2R5b0pwQm9JekswdE5HV21Wa0l2MDNDeHM5bEFvMkFqRlN4QUR4dzJSajhOQkhYMXlsRzJlVEllalpJcG1VelJRSHh3YXBZVzR5dE4wTC1RbnNYc2NURWJiSkVQZVp6NVZBV3ZEZS1YaFJvcmJMVkVmZ0txcnhSdHk1UEFTdzZtRUtXTWlJd0VKUlhSbE5tRXlLY0Zjb0RGeW56VXlyU1dndDB6bkZn?oc=5"
    },
    {
      "date": "2026-06-16",
      "title": "JPM shares jump as banks rally on easing oil shock fears and capital-return optimism | JPM Stock News",
      "source": "Quiver Quantitative",
      "url": "https://news.google.com/rss/articles/CBMiuAFBVV95cUxQSXp5T19tTWRJVEhGblhUNWxMb3VaSkpkSkNLaGRwdmo0dnZxbnI0OHhWODRUb1dNOElCNGxvUjNWTlhMT3hTLVpFc09fM1ZVZ241Tkpnd0J2dDZnWEZKbDY4QkJGcExPLVRYREN1WTBaWnR3SzJPUjZfYnluRFJBZk1reHhCUG0zdWRDUk9wLVVDQ2dmVU01Z3NTdnpVQTVXMkxOWjF0TXJjX2RnZS1KNU81eHY1X19u?oc=5"
    },
    {
      "date": "2026-06-16",
      "title": "JPMorganChase to Host Second-Quarter 2026 Earnings Call",
      "source": "Business Wire",
      "url": "https://news.google.com/rss/articles/CBMisgFBVV95cUxNNVNzQkt0SWZZOWlRUkp4Yi1KeG54MGN0UmljbEl3OUJSSGpMbUpjNVhQYXFQUEJDSGZ0b3dydkY0NmdRazMzZXlndkVnbUF5N0VaR3dkN3pnY3AzRzVGUGMyMWVoQmd2NVhkNEFXYXBwdnhjRGVnMnV3bTFWVEdhRl81MmtLUVdsaFRVZThjSk1fWVA0RlBTSjZaMGlxeGNIM2R6R2t1SWlLejg5M2hfQ3p3?oc=5"
    },
    {
      "date": "2026-06-18",
      "title": "JPMorgan Chase & Co. (JPM) – Among the Top 10 Dividend Stocks to Buy According to Reddit",
      "source": "Yahoo Finance",
      "url": "https://news.google.com/rss/articles/CBMilwFBVV95cUxQTndWYmFQal9zaUI4eGZNNmtmWTNuZW43bDZvWE5Xc1BnU00yVVgzN0ducHdMWVRrMnIxSmgwMm1sQzJZaXhNcWFXczlaa0o4aDBOM0wzakVvUWZ6c1czZHBVWW82M3pkWG9qa2pMaUxTZi1lS3Awd0VVSjctSExvemZFTmhpNU9jRGJ2aG42QmdaTFp1VEJr?oc=5"
    },
    {
      "date": "2026-06-18",
      "title": "JPMorgan Warns Chip Stock Rally Poses Risk of Market ‘Tantrums’",
      "source": "Bloomberg.com",
      "url": "https://news.google.com/rss/articles/CBMisgFBVV95cUxQTWdFNVN4bkk4WEdxWGRIOEFxX3pLVE1XdkR4ZTJJQVpzWEFTem1xd1FZRGpoQmJ1UHZIVW9EZVpmY1doX2FyWjVOU3plWTJYUlF0ck5ldXBSNzllbTJ0cXpfMTRmdXZ1aVNtY1JEWVhuT0NBbV9jMWhrMUREMnNyVHNOdUFCWm9nbnN3QWpLMl9XSWpZLUVtMnRCNW5PbmQ5dldfa3JCdWJLcFkyVmx2VnhR?oc=5"
    },
    {
      "date": "2026-04-09",
      "title": "JPMorgan Chase & Co. (JPM) – Among the 13 Bank Stocks with Highest Dividends",
      "source": "Yahoo Finance",
      "url": "https://news.google.com/rss/articles/CBMilwFBVV95cUxQN3Z6N3hGT2NtV3VITzc2a3NjYWJ2YjROWmtMZ2FiOEwzbGlRVmMyaTl1bFA4dzZjMWwydUNvSmZrcGhxVFE0WWNXc3JEa1dwa29ERFoxa1BaUTdyck1qM3VWWmF2ZTgwODFiNVN0Uy1tbnZNYWVQd0NvSzhOZlNsVDBRVHJkdU81NEFBS09jU1l4T2lRWEVr?oc=5"
    },
    {
      "date": "2026-02-05",
      "title": "Watch JPM Sees 'Opportunities' Coming Out of Tech Stocks Selloff",
      "source": "Bloomberg.com",
      "url": "https://news.google.com/rss/articles/CBMisAFBVV95cUxPajFmR3VTZjZCY1pkdjZCWnBfenRCSDR1ajM5Z3hkNGNPS0VwRVJ0SDh0RGpQNFVBQi1FOTRuN29za1lmV054NjBSZWYtQWt1RDR5aGgweEJvWlduU21LUXp2MjRKcWlhdWtZeDhOQm1QYmZ4TW5wOE92YUpqZk1JbGJfLXJEam9zOVR4bGpCclZxZUNmUjNESUdpMDJBajlQa1lYSGFkanJBUHR4UzA2TQ?oc=5"
    },
    {
      "date": "2026-05-07",
      "title": "JPMorgan Chase & Co. (NYSE:JPM) Stock Price Down 2.7% on Analyst Downgrade",
      "source": "MarketBeat",
      "url": "https://news.google.com/rss/articles/CBMivAFBVV95cUxQamxHY3hQTi1EWldzc0E2elp2Rm5QY0N5SWRIZGZpNmFKWGtBYXVkNlY2ZkgydEdNYmxyZEJYYy1EdndtY1d2ZzlWSFlvWUx2N3k3VnB5aHRmbVFuMHM1UUU4LUZ3V2dxN1NxOW1ZSWd6SEVqVEtadFBqajMwLXFCMU1RSDJwZEppOXFuMHhBRjVENWg4N1l2TlJvb2JvU2w3WVBzTTBkU2E2TXoyaE5LWGxQV2tBS1JLUWJqQQ?oc=5"
    }
  ]
};
