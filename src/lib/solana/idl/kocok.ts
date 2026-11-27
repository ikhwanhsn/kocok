/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/kocok.json`.
 */
export type Kocok = {
  "address": "F8eSDVcr233fHdzkENbfoBpoWPXyeMGvNJd7n86DNY7c",
  "metadata": {
    "name": "kocok",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "KOCOK rotating arisan vault (deterministic turn_order; Switchboard VRF on roadmap)"
  },
  "instructions": [
    {
      "name": "cancelGroup",
      "docs": [
        "Cancel is allowed only while `status == Open` (before `start_group`).",
        "After the group has started, cancellation is rejected so members who have",
        "not yet won cannot lose earlier-round contributions via organizer cancel.",
        "Members then `claim_refund` for contribution (if any) + remaining collateral.",
        "Organizer cannot sweep the vault."
      ],
      "discriminator": [
        219,
        172,
        216,
        128,
        155,
        75,
        12,
        110
      ],
      "accounts": [
        {
          "name": "organizer",
          "signer": true,
          "relations": [
            "group"
          ]
        },
        {
          "name": "group",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "claimRefund",
      "docs": [
        "Refund current-round contribution (if present) and locked collateral.",
        "Rejects contribution PDAs for older rounds; prevents double refund."
      ],
      "discriminator": [
        15,
        16,
        30,
        161,
        255,
        228,
        97,
        60
      ],
      "accounts": [
        {
          "name": "memberWallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "group",
          "writable": true,
          "relations": [
            "member"
          ]
        },
        {
          "name": "member",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "group"
              },
              {
                "kind": "account",
                "path": "memberWallet"
              }
            ]
          }
        },
        {
          "name": "contribution",
          "docs": [
            "Optional current-round contribution PDA — ownership/round/PDA checked in handler."
          ],
          "writable": true,
          "optional": true
        },
        {
          "name": "vaultAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116,
                  95,
                  97,
                  117,
                  116,
                  104,
                  111,
                  114,
                  105,
                  116,
                  121
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "memberAta",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "closeRound",
      "discriminator": [
        149,
        14,
        81,
        88,
        230,
        226,
        234,
        37
      ],
      "accounts": [
        {
          "name": "organizer",
          "signer": true,
          "relations": [
            "group"
          ]
        },
        {
          "name": "group",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "depositContribution",
      "discriminator": [
        212,
        84,
        189,
        93,
        128,
        155,
        244,
        187
      ],
      "accounts": [
        {
          "name": "memberWallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "group",
          "writable": true,
          "relations": [
            "member"
          ]
        },
        {
          "name": "member",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "group"
              },
              {
                "kind": "account",
                "path": "memberWallet"
              }
            ]
          }
        },
        {
          "name": "contribution",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  116,
                  114,
                  105,
                  98,
                  117,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "group"
              },
              {
                "kind": "account",
                "path": "memberWallet"
              },
              {
                "kind": "arg",
                "path": "round"
              }
            ]
          }
        },
        {
          "name": "tokenMint"
        },
        {
          "name": "memberAta",
          "writable": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "round",
          "type": "u16"
        }
      ]
    },
    {
      "name": "initializeGroup",
      "discriminator": [
        191,
        73,
        34,
        229,
        233,
        213,
        189,
        173
      ],
      "accounts": [
        {
          "name": "organizer",
          "writable": true,
          "signer": true
        },
        {
          "name": "tokenMint"
        },
        {
          "name": "group",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  103,
                  114,
                  111,
                  117,
                  112
                ]
              },
              {
                "kind": "account",
                "path": "organizer"
              },
              {
                "kind": "arg",
                "path": "groupSeed"
              }
            ]
          }
        },
        {
          "name": "vaultAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116,
                  95,
                  97,
                  117,
                  116,
                  104,
                  111,
                  114,
                  105,
                  116,
                  121
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "member",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "group"
              },
              {
                "kind": "account",
                "path": "organizer"
              }
            ]
          }
        },
        {
          "name": "organizerAta",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "rent",
          "address": "SysvarRent111111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "groupSeed",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "contributionAmount",
          "type": "u64"
        },
        {
          "name": "collateralAmount",
          "type": "u64"
        },
        {
          "name": "maxMembers",
          "type": "u16"
        },
        {
          "name": "roundDurationSecs",
          "type": "i64"
        }
      ]
    },
    {
      "name": "joinGroup",
      "discriminator": [
        121,
        56,
        199,
        19,
        250,
        70,
        44,
        184
      ],
      "accounts": [
        {
          "name": "memberWallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "group",
          "writable": true
        },
        {
          "name": "member",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "group"
              },
              {
                "kind": "account",
                "path": "memberWallet"
              }
            ]
          }
        },
        {
          "name": "tokenMint"
        },
        {
          "name": "memberAta",
          "writable": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "payoutWinner",
      "discriminator": [
        192,
        241,
        157,
        158,
        130,
        150,
        10,
        8
      ],
      "accounts": [
        {
          "name": "payer",
          "signer": true
        },
        {
          "name": "group",
          "writable": true
        },
        {
          "name": "winner"
        },
        {
          "name": "winnerMember",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "group"
              },
              {
                "kind": "account",
                "path": "winner"
              }
            ]
          }
        },
        {
          "name": "vaultAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116,
                  95,
                  97,
                  117,
                  116,
                  104,
                  111,
                  114,
                  105,
                  116,
                  121
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "tokenMint"
        },
        {
          "name": "winnerAta",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "winner"
              },
              {
                "kind": "const",
                "value": [
                  6,
                  221,
                  246,
                  225,
                  215,
                  101,
                  161,
                  147,
                  217,
                  203,
                  225,
                  70,
                  206,
                  235,
                  121,
                  172,
                  28,
                  180,
                  133,
                  237,
                  95,
                  91,
                  55,
                  145,
                  58,
                  140,
                  245,
                  133,
                  126,
                  255,
                  0,
                  169
                ]
              },
              {
                "kind": "account",
                "path": "tokenMint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "associatedTokenProgram",
          "address": "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"
        }
      ],
      "args": []
    },
    {
      "name": "settleDraw",
      "docs": [
        "Deterministic rotation with default skip.",
        "",
        "Rule (see `docs/SMART_CONTRACT.md`): start at `turn_cursor`, walk",
        "`turn_order`, skip Defaulted (and already-won) members, pick the next",
        "Active member who has not won. Advance `turn_cursor` past the winner.",
        "Caller passes Member PDAs in `remaining_accounts` from the cursor",
        "through the chosen winner (inclusive), in turn order."
      ],
      "discriminator": [
        175,
        154,
        75,
        30,
        118,
        117,
        107,
        194
      ],
      "accounts": [
        {
          "name": "settler",
          "signer": true
        },
        {
          "name": "group",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "slashAndCover",
      "docs": [
        "After `round_deadline`, anyone may cover an unpaid member from collateral.",
        "",
        "Allowed for `Active` and already-`Defaulted` members each round while",
        "`collateral_locked >= contribution_amount`. If collateral is insufficient,",
        "they are counted as covered with 0 and `expected_payers` is reduced so the",
        "round can still complete."
      ],
      "discriminator": [
        206,
        151,
        7,
        199,
        55,
        105,
        130,
        38
      ],
      "accounts": [
        {
          "name": "caller",
          "signer": true
        },
        {
          "name": "group",
          "writable": true,
          "relations": [
            "member"
          ]
        },
        {
          "name": "member",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "group"
              },
              {
                "kind": "account",
                "path": "member.wallet",
                "account": "member"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "startGroup",
      "docs": [
        "Lock membership, set `total_rounds = member_count`, optionally shuffle",
        "`turn_order` with SlotHashes entropy (pseudo-random; Switchboard VRF on roadmap)."
      ],
      "discriminator": [
        247,
        125,
        134,
        7,
        156,
        15,
        173,
        1
      ],
      "accounts": [
        {
          "name": "organizer",
          "signer": true,
          "relations": [
            "group"
          ]
        },
        {
          "name": "group",
          "writable": true
        },
        {
          "name": "slotHashes",
          "address": "SysvarS1otHashes111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "withdrawCollateral",
      "docs": [
        "After group Completed, members withdraw any remaining `collateral_locked`",
        "(including leftover after partial slashing)."
      ],
      "discriminator": [
        115,
        135,
        168,
        106,
        139,
        214,
        138,
        150
      ],
      "accounts": [
        {
          "name": "memberWallet",
          "writable": true,
          "signer": true
        },
        {
          "name": "group",
          "writable": true,
          "relations": [
            "member"
          ]
        },
        {
          "name": "member",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  101,
                  109,
                  98,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "group"
              },
              {
                "kind": "account",
                "path": "memberWallet"
              }
            ]
          }
        },
        {
          "name": "vaultAuthority",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116,
                  95,
                  97,
                  117,
                  116,
                  104,
                  111,
                  114,
                  105,
                  116,
                  121
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "group"
              }
            ]
          }
        },
        {
          "name": "memberAta",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    }
  ],
  "accounts": [
    {
      "name": "arisanGroup",
      "discriminator": [
        92,
        194,
        254,
        7,
        78,
        187,
        105,
        159
      ]
    },
    {
      "name": "contribution",
      "discriminator": [
        182,
        187,
        14,
        111,
        72,
        167,
        242,
        212
      ]
    },
    {
      "name": "member",
      "discriminator": [
        54,
        19,
        162,
        21,
        29,
        166,
        17,
        198
      ]
    }
  ],
  "events": [
    {
      "name": "collateralWithdrawn",
      "discriminator": [
        51,
        224,
        133,
        106,
        74,
        173,
        72,
        82
      ]
    },
    {
      "name": "contributionDeposited",
      "discriminator": [
        212,
        58,
        76,
        26,
        14,
        188,
        59,
        123
      ]
    },
    {
      "name": "drawSettled",
      "discriminator": [
        137,
        166,
        132,
        30,
        8,
        142,
        219,
        129
      ]
    },
    {
      "name": "groupCancelled",
      "discriminator": [
        59,
        49,
        243,
        198,
        10,
        174,
        169,
        2
      ]
    },
    {
      "name": "groupInitialized",
      "discriminator": [
        103,
        3,
        24,
        70,
        167,
        148,
        163,
        79
      ]
    },
    {
      "name": "groupStarted",
      "discriminator": [
        22,
        160,
        223,
        146,
        57,
        205,
        202,
        221
      ]
    },
    {
      "name": "memberJoined",
      "discriminator": [
        156,
        199,
        149,
        88,
        193,
        203,
        191,
        210
      ]
    },
    {
      "name": "memberSlashed",
      "discriminator": [
        124,
        72,
        4,
        248,
        87,
        145,
        200,
        136
      ]
    },
    {
      "name": "payoutCompleted",
      "discriminator": [
        216,
        60,
        162,
        61,
        20,
        56,
        142,
        130
      ]
    },
    {
      "name": "refundClaimed",
      "discriminator": [
        136,
        64,
        242,
        99,
        4,
        244,
        208,
        130
      ]
    },
    {
      "name": "roundClosed",
      "discriminator": [
        45,
        243,
        28,
        22,
        132,
        70,
        175,
        226
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "invalidAmount",
      "msg": "Invalid contribution or collateral amount"
    },
    {
      "code": 6001,
      "name": "invalidParams",
      "msg": "Invalid group parameters"
    },
    {
      "code": 6002,
      "name": "groupNotOpen",
      "msg": "Group is not open for joining"
    },
    {
      "code": 6003,
      "name": "groupFull",
      "msg": "Group member capacity exceeded"
    },
    {
      "code": 6004,
      "name": "invalidGroupStatus",
      "msg": "Invalid group status for this instruction"
    },
    {
      "code": 6005,
      "name": "roundNotCollecting",
      "msg": "Round is not collecting contributions"
    },
    {
      "code": 6006,
      "name": "invalidRound",
      "msg": "Invalid round number"
    },
    {
      "code": 6007,
      "name": "invalidMint",
      "msg": "Token mint mismatch"
    },
    {
      "code": 6008,
      "name": "memberInactive",
      "msg": "Member is inactive or defaulted"
    },
    {
      "code": 6009,
      "name": "duplicateContribution",
      "msg": "Duplicate contribution for this round"
    },
    {
      "code": 6010,
      "name": "contributionsIncomplete",
      "msg": "Not all required contributions are complete"
    },
    {
      "code": 6011,
      "name": "unauthorized",
      "msg": "unauthorized"
    },
    {
      "code": 6012,
      "name": "invalidRoundStatus",
      "msg": "Invalid round status for this instruction"
    },
    {
      "code": 6013,
      "name": "noEligibleMembers",
      "msg": "No eligible members / empty turn order"
    },
    {
      "code": 6014,
      "name": "invalidWinner",
      "msg": "Winner does not match settled draw"
    },
    {
      "code": 6015,
      "name": "emptyPool",
      "msg": "Pool is empty"
    },
    {
      "code": 6016,
      "name": "cannotCancel",
      "msg": "Cannot cancel group in current state"
    },
    {
      "code": 6017,
      "name": "alreadyRefunded",
      "msg": "Contribution or collateral already refunded"
    },
    {
      "code": 6018,
      "name": "mathOverflow",
      "msg": "Arithmetic overflow"
    },
    {
      "code": 6019,
      "name": "groupNotFull",
      "msg": "Group is not full; cannot start"
    },
    {
      "code": 6020,
      "name": "deadlineNotPassed",
      "msg": "Round deadline has not passed"
    },
    {
      "code": 6021,
      "name": "alreadyPaid",
      "msg": "Member already paid this round"
    },
    {
      "code": 6022,
      "name": "noCollateral",
      "msg": "Member has no locked collateral or already slashed"
    },
    {
      "code": 6023,
      "name": "invalidRefundRound",
      "msg": "Refund only allowed for the current round contribution"
    },
    {
      "code": 6024,
      "name": "alreadyWon",
      "msg": "Member already won a round"
    }
  ],
  "types": [
    {
      "name": "arisanGroup",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "organizer",
            "type": "pubkey"
          },
          {
            "name": "groupSeed",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "contributionAmount",
            "type": "u64"
          },
          {
            "name": "collateralAmount",
            "docs": [
              "Collateral required from each member (including organizer). May equal contribution_amount."
            ],
            "type": "u64"
          },
          {
            "name": "tokenMint",
            "type": "pubkey"
          },
          {
            "name": "maxMembers",
            "type": "u16"
          },
          {
            "name": "memberCount",
            "type": "u16"
          },
          {
            "name": "currentRound",
            "type": "u16"
          },
          {
            "name": "totalRounds",
            "docs": [
              "Set in `start_group` to `member_count` (one payout turn per member)."
            ],
            "type": "u16"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "groupStatus"
              }
            }
          },
          {
            "name": "roundStatus",
            "type": {
              "defined": {
                "name": "roundStatus"
              }
            }
          },
          {
            "name": "eligiblePool",
            "type": "u64"
          },
          {
            "name": "paidCount",
            "type": "u16"
          },
          {
            "name": "expectedPayers",
            "docs": [
              "Members expected to pay or be covered this round (active + coverable",
              "defaulted). Reduced when a defaulted member has insufficient collateral."
            ],
            "type": "u16"
          },
          {
            "name": "winner",
            "type": "pubkey"
          },
          {
            "name": "roundDeadline",
            "docs": [
              "Unix timestamp after which unpaid members may be slashed."
            ],
            "type": "i64"
          },
          {
            "name": "roundDurationSecs",
            "type": "i64"
          },
          {
            "name": "turnOrder",
            "docs": [
              "Join-order member wallets; optionally shuffled once at `start_group`.",
              "Pseudo-random via SlotHashes; Switchboard VRF on roadmap."
            ],
            "type": {
              "vec": "pubkey"
            }
          },
          {
            "name": "turnCursor",
            "docs": [
              "Index into `turn_order` for the next payout candidate. Advanced by",
              "`settle_draw`, which skips Defaulted (and already-won) members."
            ],
            "type": "u16"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "vaultBump",
            "type": "u8"
          },
          {
            "name": "vaultAuthorityBump",
            "type": "u8"
          },
          {
            "name": "createdAt",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "collateralWithdrawn",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "group",
            "type": "pubkey"
          },
          {
            "name": "member",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "contribution",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "group",
            "type": "pubkey"
          },
          {
            "name": "member",
            "type": "pubkey"
          },
          {
            "name": "round",
            "type": "u16"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "contributionDeposited",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "group",
            "type": "pubkey"
          },
          {
            "name": "member",
            "type": "pubkey"
          },
          {
            "name": "round",
            "type": "u16"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "paidCount",
            "type": "u16"
          }
        ]
      }
    },
    {
      "name": "drawSettled",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "group",
            "type": "pubkey"
          },
          {
            "name": "round",
            "type": "u16"
          },
          {
            "name": "winner",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "groupCancelled",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "group",
            "type": "pubkey"
          },
          {
            "name": "refundable",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "groupInitialized",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "group",
            "type": "pubkey"
          },
          {
            "name": "organizer",
            "type": "pubkey"
          },
          {
            "name": "contributionAmount",
            "type": "u64"
          },
          {
            "name": "collateralAmount",
            "type": "u64"
          },
          {
            "name": "maxMembers",
            "type": "u16"
          },
          {
            "name": "roundDurationSecs",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "groupStarted",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "group",
            "type": "pubkey"
          },
          {
            "name": "totalRounds",
            "type": "u16"
          },
          {
            "name": "roundDeadline",
            "type": "i64"
          },
          {
            "name": "turnOrder",
            "type": {
              "vec": "pubkey"
            }
          }
        ]
      }
    },
    {
      "name": "groupStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "open"
          },
          {
            "name": "active"
          },
          {
            "name": "completed"
          },
          {
            "name": "cancelledRefundable"
          }
        ]
      }
    },
    {
      "name": "member",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "group",
            "type": "pubkey"
          },
          {
            "name": "wallet",
            "type": "pubkey"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "memberStatus"
              }
            }
          },
          {
            "name": "hasWon",
            "type": "bool"
          },
          {
            "name": "wonRound",
            "type": "u16"
          },
          {
            "name": "lastPaidRound",
            "type": "u16"
          },
          {
            "name": "collateralLocked",
            "type": "u64"
          },
          {
            "name": "collateralSlashed",
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "memberJoined",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "group",
            "type": "pubkey"
          },
          {
            "name": "member",
            "type": "pubkey"
          },
          {
            "name": "memberCount",
            "type": "u16"
          }
        ]
      }
    },
    {
      "name": "memberSlashed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "group",
            "type": "pubkey"
          },
          {
            "name": "member",
            "type": "pubkey"
          },
          {
            "name": "round",
            "type": "u16"
          },
          {
            "name": "coverAmount",
            "type": "u64"
          },
          {
            "name": "paidCount",
            "type": "u16"
          }
        ]
      }
    },
    {
      "name": "memberStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "active"
          },
          {
            "name": "inactive"
          },
          {
            "name": "defaulted"
          }
        ]
      }
    },
    {
      "name": "payoutCompleted",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "group",
            "type": "pubkey"
          },
          {
            "name": "round",
            "type": "u16"
          },
          {
            "name": "winner",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "refundClaimed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "group",
            "type": "pubkey"
          },
          {
            "name": "member",
            "type": "pubkey"
          },
          {
            "name": "contributionAmount",
            "type": "u64"
          },
          {
            "name": "collateralAmount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "roundClosed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "group",
            "type": "pubkey"
          },
          {
            "name": "round",
            "type": "u16"
          },
          {
            "name": "groupStatus",
            "type": "u8"
          },
          {
            "name": "roundDeadline",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "roundStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "open"
          },
          {
            "name": "collecting"
          },
          {
            "name": "contributionsComplete"
          },
          {
            "name": "drawSettled"
          },
          {
            "name": "payoutCompleted"
          },
          {
            "name": "completed"
          }
        ]
      }
    }
  ]
};
