/**
 * Recorded index snapshot - generated, do not edit.
 *
 * Produced by `node scripts/export-snapshot.mjs` from apps/api/waypoint.db.
 * A static host cannot run the read API, so the deployed UI is given real chain
 * data frozen at 2026-12-15T17:49:50.123Z, and labels it as a snapshot in the UI.
 */

import type { NetworkStats, RejectedCandidate, Seller, Settlement } from "./types";

export const SNAPSHOT_RECORDED_AT = "2026-12-15T17:49:50.123Z";

export const SNAPSHOT_SELLERS: Seller[] = [
  {
    "id": "rail402-weather",
    "name": "Rail402 Weather",
    "description": "Current weather for a city, quoted per call. Listed in Rail402's Bazaar with a domain-verified listing and 784 recorded settlements.",
    "endpoint": "https://demo.rail402.dev/weather?city=Istanbul",
    "category": "weather",
    "network": "stellar:testnet",
    "price": {
      "amount": "0.001",
      "asset": {
        "code": "USDC",
        "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
        "decimals": 7
      }
    },
    "payTo": "GBSVTVRQ4AEFRNGH2MIOOWZSAVLZKOKNKI4UAGSMBZSNRP4I3FL3ELYP",
    "scheme": "exact",
    "x402Version": 2,
    "status": "verified",
    "latestProbe": {
      "probedAt": "2026-12-15T17:48:28.256Z",
      "httpStatus": 402,
      "latencyMs": 772,
      "challengeValid": true,
      "challengeSource": "header",
      "challengeRaw": "{\"x402Version\":2,\"error\":\"Payment required\",\"resource\":{\"url\":\"https://demo.rail402.dev/weather?city=Istanbul\",\"description\":\"Current weather for a city\",\"mimeType\":\"application/json\"},\"accepts\":[{\"scheme\":\"exact\",\"network\":\"stellar:testnet\",\"amount\":\"10000\",\"asset\":\"CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA\",\"payTo\":\"GBSVTVRQ4AEFRNGH2MIOOWZSAVLZKOKNKI4UAGSMBZSNRP4I3FL3ELYP\",\"maxTimeoutSeconds\":300,\"extra\":{\"areFeesSponsored\":true}}],\"extensions\":{\"bazaar\":{\"info\":{\"input\":{\"type\":\"http\",\"queryParams\":{\"city\":\"Istanbul\"},\"method\":\"GET\"},\"output\":{\"type\":\"json\",\"example\":{\"city\":\"Istanbul\",\"temperature\":21,\"conditions\":\"sunny\"}}},\"schema\":{\"$schema\":\"https://json-schema.org/draft/2020-12/schema\",\"type\":\"object\",\"properties\":{\"input\":{\"type\":\"object\",\"properties\":{\"type\":{\"type\":\"string\",\"const\":\"http\"},\"method\":{\"type\":\"string\",\"enum\":[\"GET\"]},\"queryParams\":{\"type\":\"object\",\"properties\":{\"city\":{\"type\":\"string\",\"maxLength\":80,\"description\":\"City name\"}},\"required\":[\"city\"],\"additionalProperties\":false}},\"required\":[\"type\",\"method\"],\"additionalProperties\":false},\"output\":{\"type\":\"object\",\"properties\":{\"type\":{\"type\":\"string\"},\"example\":{\"type\":\"object\"}},\"required\":[\"type\"]}},\"required\":[\"input\"]}}}}",
      "challenge": {
        "x402Version": 2,
        "scheme": "exact",
        "network": "stellar:testnet",
        "payTo": "GBSVTVRQ4AEFRNGH2MIOOWZSAVLZKOKNKI4UAGSMBZSNRP4I3FL3ELYP",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      }
    },
    "uptime": {
      "window": "7d",
      "probes": 7,
      "ok": 7,
      "ratio": 1
    },
    "priceHistory": [
      {
        "observedAt": "2026-12-12T16:57:56.252Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-12T17:23:25.213Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-12T18:59:16.679Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-12T18:59:26.168Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-12T21:23:37.640Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-15T11:34:11.773Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-15T15:44:44.602Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-15T17:19:24.532Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-15T17:48:28.256Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      }
    ],
    "settlements": {
      "txCount": 6,
      "volumeByAsset": [
        {
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          },
          "amount": "0.006"
        }
      ],
      "uniquePayers": 4,
      "lastSettlementAt": "2026-12-14T05:07:37Z"
    },
    "docsUrl": "https://testnet.rail402.dev/discovery/resources"
  },
  {
    "id": "reflector-xlm-price",
    "name": "Reflector XLM Price",
    "description": "Current XLM price from Reflector Pulse, settled in testnet USDC. A single gated endpoint used as an x402 integration demo.",
    "endpoint": "https://paid-price-api.vercel.app/price/xlm",
    "category": "market-data",
    "network": "stellar:testnet",
    "price": {
      "amount": "0.001",
      "asset": {
        "code": "USDC",
        "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
        "decimals": 7
      }
    },
    "payTo": "GBGDV5QFZFZV5N32S4QWWYFBQFYZXEW2ZOTFXD77EHJULVIK24D5YSDA",
    "scheme": "exact",
    "x402Version": 2,
    "status": "verified",
    "latestProbe": {
      "probedAt": "2026-12-15T17:48:29.041Z",
      "httpStatus": 402,
      "latencyMs": 2172,
      "challengeValid": true,
      "challengeSource": "header",
      "challengeRaw": "{\"x402Version\":2,\"error\":\"Payment required\",\"resource\":{\"url\":\"https://paid-price-api.vercel.app/price/xlm\",\"description\":\"Current XLM price from Reflector Pulse (USDC-settled)\",\"mimeType\":\"\"},\"accepts\":[{\"scheme\":\"exact\",\"network\":\"stellar:testnet\",\"amount\":\"10000\",\"asset\":\"CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA\",\"payTo\":\"GBGDV5QFZFZV5N32S4QWWYFBQFYZXEW2ZOTFXD77EHJULVIK24D5YSDA\",\"maxTimeoutSeconds\":300,\"extra\":{\"areFeesSponsored\":true}}]}",
      "challenge": {
        "x402Version": 2,
        "scheme": "exact",
        "network": "stellar:testnet",
        "payTo": "GBGDV5QFZFZV5N32S4QWWYFBQFYZXEW2ZOTFXD77EHJULVIK24D5YSDA",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      }
    },
    "uptime": {
      "window": "7d",
      "probes": 7,
      "ok": 7,
      "ratio": 1
    },
    "priceHistory": [
      {
        "observedAt": "2026-12-12T16:57:57.627Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-12T17:23:26.316Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-12T18:59:18.293Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-12T18:59:27.440Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-12T21:23:37.978Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-15T11:34:12.096Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-15T15:44:44.933Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-15T17:19:24.918Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-15T17:48:29.041Z",
        "price": {
          "amount": "0.001",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      }
    ],
    "settlements": {
      "txCount": 0,
      "volumeByAsset": [],
      "uniquePayers": 0,
      "lastSettlementAt": null
    },
    "repoUrl": "https://github.com/Bran18/paid-price-api"
  },
  {
    "id": "try-cli-jukj-onrender-com-fortune",
    "name": "try-cli-jukj.onrender.com/fortune",
    "description": "A fortune-cookie fortune with six lucky numbers. Pick a topic (wisdom, luck, love, work, adventure) or get a random one.",
    "endpoint": "https://try-cli-jukj.onrender.com/fortune",
    "category": "entertainment",
    "network": "stellar:testnet",
    "price": {
      "amount": "0.01",
      "asset": {
        "code": "USDC",
        "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
        "decimals": 7
      }
    },
    "payTo": "GBCKZHYGFWRS77UVZCOGTST55OL3HHXDSAYZRKPNBQGO5DXHSCBGRL7B",
    "scheme": "exact",
    "x402Version": 2,
    "status": "verified",
    "latestProbe": {
      "probedAt": "2026-12-15T17:48:31.815Z",
      "httpStatus": 402,
      "latencyMs": 585,
      "challengeValid": true,
      "challengeSource": "header",
      "challengeRaw": "{\"x402Version\":2,\"error\":\"Payment required\",\"resource\":{\"url\":\"https://try-cli-jukj.onrender.com/fortune\",\"description\":\"A fortune-cookie fortune with six lucky numbers. Pick a topic (wisdom, luck, love, work, adventure) or get a random one.\",\"mimeType\":\"application/json\",\"serviceName\":\"Stellar Fortunes\",\"tags\":[\"fortune\",\"fortune-cookie\",\"lucky-numbers\",\"wisdom\",\"fun\"]},\"accepts\":[{\"scheme\":\"exact\",\"network\":\"stellar:testnet\",\"amount\":\"100000\",\"asset\":\"CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA\",\"payTo\":\"GBCKZHYGFWRS77UVZCOGTST55OL3HHXDSAYZRKPNBQGO5DXHSCBGRL7B\",\"maxTimeoutSeconds\":60,\"extra\":{\"areFeesSponsored\":true}}],\"extensions\":{\"bazaar\":{\"info\":{\"input\":{\"type\":\"http\",\"queryParams\":{\"topic\":\"luck\"},\"method\":\"GET\"},\"output\":{\"type\":\"json\",\"example\":{\"fortune\":\"A pleasant surprise is waiting for you.\",\"topic\":\"luck\",\"luckyNumbers\":[3,12,19,27,34,41]}}},\"schema\":{\"$schema\":\"https://json-schema.org/draft/2020-12/schema\",\"type\":\"object\",\"properties\":{\"input\":{\"type\":\"object\",\"properties\":{\"type\":{\"type\":\"string\",\"const\":\"http\"},\"method\":{\"type\":\"string\",\"enum\":[\"GET\"]},\"queryParams\":{\"type\":\"object\",\"properties\":{\"topic\":{\"type\":\"string\",\"description\":\"Kind of fortune: wisdom, luck, love, work, or adventure. Random if omitted.\",\"enum\":[\"wisdom\",\"luck\",\"love\",\"work\",\"adventure\"]}}}},\"required\":[\"type\",\"method\"],\"additionalProperties\":false},\"output\":{\"type\":\"object\",\"properties\":{\"type\":{\"type\":\"string\"},\"example\":{\"type\":\"object\"}},\"required\":[\"type\"]}},\"required\":[\"input\"]}}}}",
      "challenge": {
        "x402Version": 2,
        "scheme": "exact",
        "network": "stellar:testnet",
        "payTo": "GBCKZHYGFWRS77UVZCOGTST55OL3HHXDSAYZRKPNBQGO5DXHSCBGRL7B",
        "price": {
          "amount": "0.01",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      }
    },
    "uptime": {
      "window": "7d",
      "probes": 5,
      "ok": 2,
      "ratio": 0.4
    },
    "priceHistory": [
      {
        "observedAt": "2026-12-15T17:19:34.967Z",
        "price": {
          "amount": "0.01",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      },
      {
        "observedAt": "2026-12-15T17:48:31.815Z",
        "price": {
          "amount": "0.01",
          "asset": {
            "code": "USDC",
            "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
            "decimals": 7
          }
        }
      }
    ],
    "settlements": {
      "txCount": 0,
      "volumeByAsset": [],
      "uniquePayers": 0,
      "lastSettlementAt": null
    }
  }
];

export const SNAPSHOT_SETTLEMENTS: Settlement[] = [
  {
    "txHash": "7c62d1d1d71495022593aba78a155c7ee9215fe994a8b9f7d0834a9e1e4c1d23",
    "network": "stellar:testnet",
    "ledger": 6240241,
    "closedAt": "2026-12-14T05:07:37Z",
    "facilitator": {
      "name": "Rail402",
      "feeAccount": "GDSB5RG7NZVRJMS7KWTPUWTXNVX7W4X5HMALNGASBCPWAUKHN3IESI24"
    },
    "channelSource": "GAR5CLAJQT3FQ2MOVUY45N2GL2I2SFIOLQSFBF3Y5XW7OIFNDYUT4JIA",
    "amount": "0.001",
    "asset": {
      "code": "USDC",
      "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      "decimals": 7
    },
    "from": "GCOXKC7T6P6DFHKVNPM2U7BUDWENUXE27USPKJEN3RMIH4BGPGLD6D47",
    "to": "GBSVTVRQ4AEFRNGH2MIOOWZSAVLZKOKNKI4UAGSMBZSNRP4I3FL3ELYP",
    "sellerId": "rail402-weather",
    "confidence": "confirmed",
    "evidence": {
      "feeBump": true,
      "innerFunction": "transfer",
      "contractId": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      "signerMatched": true
    }
  },
  {
    "txHash": "9934eeffc693cce18d21a12809b33f7240df9261f8ef1de21a212f269a9be757",
    "network": "stellar:testnet",
    "ledger": 6240237,
    "closedAt": "2026-12-14T05:07:17Z",
    "facilitator": {
      "name": "Rail402",
      "feeAccount": "GDSB5RG7NZVRJMS7KWTPUWTXNVX7W4X5HMALNGASBCPWAUKHN3IESI24"
    },
    "channelSource": "GBPVDJYRKMY3MNKK2DLY5H6RQTFRLTUH5AEOVTECRXV7NJRSDE67KDUP",
    "amount": "0.001",
    "asset": {
      "code": "USDC",
      "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      "decimals": 7
    },
    "from": "GCOXKC7T6P6DFHKVNPM2U7BUDWENUXE27USPKJEN3RMIH4BGPGLD6D47",
    "to": "GBSVTVRQ4AEFRNGH2MIOOWZSAVLZKOKNKI4UAGSMBZSNRP4I3FL3ELYP",
    "sellerId": "rail402-weather",
    "confidence": "confirmed",
    "evidence": {
      "feeBump": true,
      "innerFunction": "transfer",
      "contractId": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      "signerMatched": true
    }
  },
  {
    "txHash": "d4197d52fb6f90c036228f53c10b1dfe62ab06a6f63d4c79c3e319a09bd9b5e4",
    "network": "stellar:testnet",
    "ledger": 6240232,
    "closedAt": "2026-12-14T05:06:52Z",
    "facilitator": {
      "name": "Rail402",
      "feeAccount": "GDSB5RG7NZVRJMS7KWTPUWTXNVX7W4X5HMALNGASBCPWAUKHN3IESI24"
    },
    "channelSource": "GDMDHIBZMRK23MBRYKXMGSOCSKR2FS4Y5HUVAVXLEYZ6LYMMNFRIL3BQ",
    "amount": "0.001",
    "asset": {
      "code": "USDC",
      "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      "decimals": 7
    },
    "from": "GCOXKC7T6P6DFHKVNPM2U7BUDWENUXE27USPKJEN3RMIH4BGPGLD6D47",
    "to": "GBSVTVRQ4AEFRNGH2MIOOWZSAVLZKOKNKI4UAGSMBZSNRP4I3FL3ELYP",
    "sellerId": "rail402-weather",
    "confidence": "confirmed",
    "evidence": {
      "feeBump": true,
      "innerFunction": "transfer",
      "contractId": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      "signerMatched": true
    }
  },
  {
    "txHash": "fee635872ee0f1558e7ed84dc0d4641fa16a586d79bc4dd7679651322a3db2c2",
    "network": "stellar:testnet",
    "ledger": 6217600,
    "closedAt": "2026-12-12T21:40:52Z",
    "facilitator": {
      "name": "Rail402",
      "feeAccount": "GDSB5RG7NZVRJMS7KWTPUWTXNVX7W4X5HMALNGASBCPWAUKHN3IESI24"
    },
    "channelSource": "GC7GHVTABNEVPRJQTJEYM5CHGN2PAWJRK4UC63DR54IL2442S773A4AW",
    "amount": "0.001",
    "asset": {
      "code": "USDC",
      "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      "decimals": 7
    },
    "from": "GAH5F3I565PTXBAZXMBNUWXWAGGPLXPPL3NPI2XP3FN25P6AUF3D462S",
    "to": "GBSVTVRQ4AEFRNGH2MIOOWZSAVLZKOKNKI4UAGSMBZSNRP4I3FL3ELYP",
    "sellerId": "rail402-weather",
    "confidence": "confirmed",
    "evidence": {
      "feeBump": true,
      "innerFunction": "transfer",
      "contractId": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      "signerMatched": true
    }
  },
  {
    "txHash": "2d089d12e8f08c4c534399f588ba302a4a24e94d0c71e4ae177d43a1d8aca9d5",
    "network": "stellar:testnet",
    "ledger": 6211729,
    "closedAt": "2026-12-12T13:31:37Z",
    "facilitator": {
      "name": "Rail402",
      "feeAccount": "GDSB5RG7NZVRJMS7KWTPUWTXNVX7W4X5HMALNGASBCPWAUKHN3IESI24"
    },
    "channelSource": "GC5A6STFI77COTMZJ2WGAVJYRRVTW6MAV5BG6N7FWSQOG5ALXTAYP6S6",
    "amount": "0.001",
    "asset": {
      "code": "USDC",
      "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      "decimals": 7
    },
    "from": "GA4QAMFRRMKEUE2MH3XIMBT3ZAY733KZTZ5V45CRZGFXZG5CUI4M4GID",
    "to": "GBSVTVRQ4AEFRNGH2MIOOWZSAVLZKOKNKI4UAGSMBZSNRP4I3FL3ELYP",
    "sellerId": "rail402-weather",
    "confidence": "confirmed",
    "evidence": {
      "feeBump": true,
      "innerFunction": "transfer",
      "contractId": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      "signerMatched": true
    }
  },
  {
    "txHash": "005acd2de12362a8185d9f7608a8776d7dcbee0401840027d319d394185481cc",
    "network": "stellar:testnet",
    "ledger": 6172330,
    "closedAt": "2026-12-10T06:48:20Z",
    "facilitator": {
      "name": "Rail402",
      "feeAccount": "GDSB5RG7NZVRJMS7KWTPUWTXNVX7W4X5HMALNGASBCPWAUKHN3IESI24"
    },
    "channelSource": "GBBVPTUI45YRMXPXPIJMX4LFD3RA562255AUZ2DUPO67VNCCUPF2JSIT",
    "amount": "0.001",
    "asset": {
      "code": "USDC",
      "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      "decimals": 7
    },
    "from": "GDEBGLEHMBGKZ6GQSHEZGITBDTCLMPSH7S2ELHWWSRDPM4E747CMMHTT",
    "to": "GBSVTVRQ4AEFRNGH2MIOOWZSAVLZKOKNKI4UAGSMBZSNRP4I3FL3ELYP",
    "sellerId": "rail402-weather",
    "confidence": "confirmed",
    "evidence": {
      "feeBump": true,
      "innerFunction": "transfer",
      "contractId": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      "signerMatched": true
    }
  },
  {
    "txHash": "37e21c2476a94c3334b7f5d46ac8006a4b31b70b832bdcf3d10570dbf9a943ce",
    "network": "stellar:testnet",
    "ledger": 6172327,
    "closedAt": "2026-12-10T06:48:05Z",
    "facilitator": {
      "name": "Rail402",
      "feeAccount": "GDSB5RG7NZVRJMS7KWTPUWTXNVX7W4X5HMALNGASBCPWAUKHN3IESI24"
    },
    "channelSource": "GABX5XKY4THERERQLOMQDN7YFTAYG5I7B3ER6WB5XZOCRPG3MUCQJH6E",
    "amount": "0.01",
    "asset": {
      "code": "USDC",
      "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      "decimals": 7
    },
    "from": "GDEBGLEHMBGKZ6GQSHEZGITBDTCLMPSH7S2ELHWWSRDPM4E747CMMHTT",
    "to": "GBDA34LRLXBNQMR7A74AZHXOPEM3W4TD4XFB32KNTGVJ7N5LVZMLHDEC",
    "sellerId": null,
    "confidence": "confirmed",
    "evidence": {
      "feeBump": true,
      "innerFunction": "transfer",
      "contractId": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
      "signerMatched": true
    }
  }
];

export const SNAPSHOT_REJECTED: RejectedCandidate[] = [
  {
    "txHash": "af340f92d581242d5a488698e56132e64cf2c2a15d5dc12065bd15c62a38f45c",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T14:40:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "36121f440268666c882cff5f6ee4c1ad7eda712255aa3b583fbc6769662bddfa",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T14:40:42Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "not_sep41_contract",
    "detail": "transfer invoked on CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC, which is not an allowlisted SEP-41 token"
  },
  {
    "txHash": "3ab3e0dc6990c6c5f773a55d78d9f55a33b6c31b3e916c64bc9bc759267dfcd2",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T14:40:32Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "no_invoke_contract",
    "detail": "no decodable invoke_host_function operation"
  },
  {
    "txHash": "060f2c9358703e35bd4cbabd8f2d696a4598c7ef5fbcd13559ac302c98ee80fe",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T14:30:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "63a88fd0f4225912aef00066de2299f3d38e3ddc12df247ac9859a1e0fdb4b10",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T14:20:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "e7b03c425ca5b452d35cf0b26059adf929769e0d2f2acef7293a44d6701be215",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T14:10:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "ba3b92ca1fc5589c52e7aade1975a6d18664309779c7262623d7fb46cf7bfc01",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T14:00:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "1a2b535afd50d0c621886d0aeea165090eb25332d2bbcd8f9d1cd1ab13716c55",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T13:50:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "1c1d73cdf6ff13c1f5dac68663f6d400646c27d278050ae7901212f7da4e6702",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T13:40:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "77b365bf41e0afa4ca38059b70a5e3ffb51389bb6928c803471bccd59ecad835",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T13:30:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "1f75fb09f9af9ea01c84b192018b97b98329dd29c4b9ffdfeac947e1405b3e17",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T13:20:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "2c3ddc9424c21a083584ab81f72d4ebd05f27be1f41cceaad8be2369e01f61ad",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T13:10:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "dea8aa40707917bdb4bfb29db7ba25c26be7989f82367599b9a37b0ce58dea47",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T13:00:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "440fbafcc03d9efac5ad16143a7f63c9c7b6ac7dfde1f9a81c025755a464ccf4",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T12:50:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "5db8ffa4f6e5b889ab36d3848c59f8e1a7b668a1b240da85f80572a619ddc92d",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T12:40:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "2d56550fb2e7ae9aeb89e8d14c952436348f1272dc2f2284e7e3e5dcc10629ef",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T12:30:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "50332d552bbfe000106501117ada23005085e0e041a83d3f2173a3fc7b387f9a",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T12:20:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "e05b83f9dc53679cb6c1cc4bf7f0cddd33030bcdf3b2a85b56e7dfddf244cdfc",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T12:10:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "6629def90e8fa5c7ee708d3feb583e316b1ad3379ac1324726e37beadb152448",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T12:00:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "61f974e9e8a0d58d1ece73844ae5826e6978767a42703ac86e395cabb7f54746",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T11:50:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "eb8544e8f83c7808ea8fb260f8481e075caf1a5cffacb97146be1dc295ab66f5",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T11:40:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "7bcc21e99895eab90de3155accecc42702aa27990f9b55516f9a19b24508a1b5",
    "network": "stellar:testnet",
    "observedAt": "2026-12-12T11:30:52Z",
    "facilitatorName": "OpenZeppelin Relayer",
    "feeAccount": "GCNJB6V5YIODDSSCWXZ2VOKMRPRVZ2V723RRQS6STXE6NWTGVOJY35CN",
    "reason": "inner_op_not_transfer",
    "detail": "invoked current_seed on CAKVUHDKKEG6SYUAVMQMDRMUGCNQJS74BP45NNYS7Y2TTYUMYFSLA7EU, not transfer on an allowlisted token"
  },
  {
    "txHash": "452afa69451738ace1e6ecbcd04de1721e441b20a27b5de5a98eccd9a1758709",
    "network": "stellar:testnet",
    "observedAt": "2026-12-06T13:22:48Z",
    "facilitatorName": "Rail402",
    "feeAccount": "GDSB5RG7NZVRJMS7KWTPUWTXNVX7W4X5HMALNGASBCPWAUKHN3IESI24",
    "reason": "no_invoke_contract",
    "detail": "transaction carries no operations"
  },
  {
    "txHash": "7f9927fdf7e3810a09997715e9cd95e1b51ab42cce21f9f4d2e0850ff0b8c4a2",
    "network": "stellar:testnet",
    "observedAt": "2026-12-06T13:22:43Z",
    "facilitatorName": "Rail402",
    "feeAccount": "GDSB5RG7NZVRJMS7KWTPUWTXNVX7W4X5HMALNGASBCPWAUKHN3IESI24",
    "reason": "no_invoke_contract",
    "detail": "transaction carries no operations"
  },
  {
    "txHash": "c637f88fe99ac892ace27b97b667d68abdd2b3cc503718c2d0dd6f7c085da83e",
    "network": "stellar:testnet",
    "observedAt": "2026-12-06T13:22:38Z",
    "facilitatorName": "Rail402",
    "feeAccount": "GDSB5RG7NZVRJMS7KWTPUWTXNVX7W4X5HMALNGASBCPWAUKHN3IESI24",
    "reason": "no_invoke_contract",
    "detail": "transaction carries no operations"
  }
];

export const SNAPSHOT_STATS: NetworkStats = {
  "network": "stellar:testnet",
  "window": "30d",
  "settlements": 7,
  "volumeByAsset": [
    {
      "asset": {
        "code": "USDC",
        "contract": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
        "decimals": 7
      },
      "amount": "0.016"
    }
  ],
  "uniqueSellers": 1,
  "uniquePayers": 4,
  "facilitators": [
    "Rail402"
  ],
  "rejected": 25,
  "asOf": "2026-12-15T17:49:50.116Z"
};
