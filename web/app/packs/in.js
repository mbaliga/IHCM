// The India country pack. Data only: every figure has its start date, source and how far it was checked.
// "confirmed" was read on an official page, "secondary" on other sites, "unconfirmed" was not established.
export default {
 "format": "ihcm-country-pack/1",
 "country": "IN",
 "name": "India",
 "version": "2027.01",
 "asOf": "2027-01-01",
 "currency": "INR",
 "notice": "A local accountant or labour lawyer must check these figures before anyone is paid through them.",
 "states": {
  "TS": "Telangana",
  "KA": "Karnataka",
  "MH": "Maharashtra",
  "WB": "West Bengal",
  "TN": "Tamil Nadu (Chennai)",
  "DL": "Delhi"
 },
 "figures": {
  "tax.new.slabs": {
   "label": "Income tax slabs, new regime",
   "values": [
    {
     "from": "2026-04-01",
     "value": [
      [
       400000,
       0
      ],
      [
       800000,
       0.05
      ],
      [
       1200000,
       0.1
      ],
      [
       1600000,
       0.15
      ],
      [
       2000000,
       0.2
      ],
      [
       2400000,
       0.25
      ],
      [
       null,
       0.3
      ]
     ],
     "source": "https://www.incometaxindia.gov.in/w/section-202-78",
     "checked": "confirmed"
    }
   ]
  },
  "tax.old.slabs": {
   "label": "Income tax slabs, old regime, under 60",
   "values": [
    {
     "from": "2026-04-01",
     "value": [
      [
       250000,
       0
      ],
      [
       500000,
       0.05
      ],
      [
       1000000,
       0.2
      ],
      [
       null,
       0.3
      ]
     ],
     "source": "https://www.indiabudget.gov.in/doc/memo.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "tax.new.standardDeduction": {
   "label": "Standard deduction, new regime",
   "values": [
    {
     "from": "2026-04-01",
     "value": 75000,
     "source": "https://www.incometaxindia.gov.in/w/section-19-206",
     "checked": "confirmed"
    }
   ]
  },
  "tax.old.standardDeduction": {
   "label": "Standard deduction, old regime",
   "values": [
    {
     "from": "2026-04-01",
     "value": 50000,
     "source": "https://www.incometaxindia.gov.in/w/section-19-206",
     "checked": "confirmed"
    }
   ]
  },
  "tax.new.rebate": {
   "label": "Rebate, new regime",
   "values": [
    {
     "from": "2026-04-01",
     "value": {
      "limit": 1200000,
      "max": 60000,
      "marginal": true
     },
     "source": "https://www.incometaxindia.gov.in/w/section-156-84",
     "checked": "confirmed"
    }
   ]
  },
  "tax.old.rebate": {
   "label": "Rebate, old regime",
   "values": [
    {
     "from": "2026-04-01",
     "value": {
      "limit": 500000,
      "max": 12500,
      "marginal": false
     },
     "source": "https://www.incometaxindia.gov.in/w/section-156-84",
     "checked": "confirmed"
    }
   ]
  },
  "tax.new.surcharge": {
   "label": "Surcharge, new regime",
   "values": [
    {
     "from": "2026-04-01",
     "value": [
      [
       5000000,
       0
      ],
      [
       10000000,
       0.1
      ],
      [
       20000000,
       0.15
      ],
      [
       null,
       0.25
      ]
     ],
     "source": "https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1",
     "checked": "confirmed"
    }
   ]
  },
  "tax.old.surcharge": {
   "label": "Surcharge, old regime",
   "values": [
    {
     "from": "2026-04-01",
     "value": [
      [
       5000000,
       0
      ],
      [
       10000000,
       0.1
      ],
      [
       20000000,
       0.15
      ],
      [
       50000000,
       0.25
      ],
      [
       null,
       0.37
      ]
     ],
     "source": "https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1",
     "checked": "confirmed"
    }
   ]
  },
  "tax.cess": {
   "label": "Health and education cess",
   "values": [
    {
     "from": "2026-04-01",
     "value": 0.04,
     "source": "https://www.indiabudget.gov.in/doc/memo.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "pf.employeeRate": {
   "label": "Provident fund, employee",
   "values": [
    {
     "from": "2025-11-21",
     "value": 0.12,
     "source": "https://egazette.gov.in/WriteReadData/2026/274112.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "pf.employerRate": {
   "label": "Provident fund, employer",
   "values": [
    {
     "from": "2025-11-21",
     "value": 0.12,
     "source": "https://egazette.gov.in/WriteReadData/2026/274112.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "pf.ceiling": {
   "label": "Provident fund wage ceiling",
   "values": [
    {
     "from": "2025-11-21",
     "value": 15000,
     "source": "https://www.labour.gov.in/static/uploads/2026/12/c04cb2d8b2c5c0cf867ffa37f23f7f43.pdf",
     "checked": "confirmed"
    },
    {
     "from": "2026-09-17",
     "value": 25000,
     "source": "https://www.labour.gov.in/static/uploads/2026/12/c04cb2d8b2c5c0cf867ffa37f23f7f43.pdf",
     "checked": "confirmed",
     "note": "Raised by S.O. 5109(E)."
    }
   ]
  },
  "pf.epsRate": {
   "label": "Pension share of the employer part",
   "values": [
    {
     "from": "2025-11-21",
     "value": 0.0833,
     "source": "https://egazette.gov.in/WriteReadData/2026/273951.pdf",
     "checked": "unconfirmed",
     "note": "Rate under the earlier scheme, taken to be the same."
    },
    {
     "from": "2026-06-29",
     "value": 0.0833,
     "source": "https://egazette.gov.in/WriteReadData/2026/273951.pdf",
     "checked": "confirmed",
     "note": "One notice says one-third of 25, the scheme says 8.33."
    }
   ]
  },
  "pf.edliRate": {
   "label": "Insurance (EDLI), employer",
   "values": [
    {
     "from": "2025-11-21",
     "value": 0.005,
     "source": "https://egazette.gov.in/WriteReadData/2026/274104.pdf",
     "checked": "unconfirmed",
     "note": "Rate under the earlier scheme, taken to be the same."
    },
    {
     "from": "2026-06-29",
     "value": 0.005,
     "source": "https://egazette.gov.in/WriteReadData/2026/274104.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "pf.adminRate": {
   "label": "Provident fund admin charge, employer",
   "values": [
    {
     "from": "2025-11-21",
     "value": 0.005,
     "source": "https://www.scconline.com/blog/post/2026/12/31/epfo-administrative-charges-2026-notification/",
     "checked": "unconfirmed",
     "note": "Rate under the earlier scheme, taken to be the same."
    },
    {
     "from": "2026-06-29",
     "value": 0.005,
     "source": "https://www.scconline.com/blog/post/2026/12/31/epfo-administrative-charges-2026-notification/",
     "checked": "secondary"
    }
   ]
  },
  "pf.threshold": {
   "label": "Employees before provident fund applies",
   "values": [
    {
     "from": "2025-11-21",
     "value": 20,
     "source": "https://www.labour.gov.in/static/uploads/2026/11/da640b1558a315e81e22ce5ac12f463f.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "esi.employeeRate": {
   "label": "State insurance, employee",
   "values": [
    {
     "from": "2019-07-01",
     "value": 0.0075,
     "source": "https://esic.gov.in/contribution",
     "checked": "confirmed"
    }
   ]
  },
  "esi.employerRate": {
   "label": "State insurance, employer",
   "values": [
    {
     "from": "2019-07-01",
     "value": 0.0325,
     "source": "https://esic.gov.in/contribution",
     "checked": "confirmed"
    }
   ]
  },
  "esi.limit": {
   "label": "State insurance wage limit",
   "values": [
    {
     "from": "2025-11-21",
     "value": 21000,
     "source": "https://www.labour.gov.in/static/uploads/2026/12/c04cb2d8b2c5c0cf867ffa37f23f7f43.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "esi.threshold": {
   "label": "Employees before state insurance applies",
   "values": [
    {
     "from": "2025-11-21",
     "value": 10,
     "source": "https://www.labour.gov.in/static/uploads/2026/02/83978455025732b99b0165def80ab171.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "pt.TS": {
   "label": "Profession tax, Telangana",
   "values": [
    {
     "from": "2026-04-01",
     "value": {
      "period": "month",
      "slabs": [
       [
        15000,
        0
       ],
       [
        20000,
        150
       ],
       [
        null,
        200
       ]
      ]
     },
     "source": "https://cleartax.in/s/professional-tax-telangana",
     "checked": "secondary"
    }
   ]
  },
  "pt.KA": {
   "label": "Profession tax, Karnataka",
   "values": [
    {
     "from": "2026-04-01",
     "value": {
      "period": "month",
      "slabs": [
       [
        24999,
        0
       ],
       [
        null,
        200
       ]
      ],
      "february": 300
     },
     "source": "https://pt.kar.nic.in/documents/pt%20amendment%20bill.pdf",
     "checked": "secondary",
     "note": "The extra 100 in February rests on secondary sources."
    }
   ]
  },
  "pt.MH": {
   "label": "Profession tax, Maharashtra",
   "values": [
    {
     "from": "2026-04-01",
     "value": {
      "period": "month",
      "slabs": [
       [
        7500,
        0
       ],
       [
        10000,
        175
       ],
       [
        null,
        200
       ]
      ],
      "women": [
       [
        25000,
        0
       ],
       [
        null,
        200
       ]
      ],
      "february": 300
     },
     "source": "https://www.zoho.com/in/payroll/academy/payroll-laws/maharashtra/professional-tax.html",
     "checked": "secondary"
    }
   ]
  },
  "pt.WB": {
   "label": "Profession tax, West Bengal",
   "values": [
    {
     "from": "2026-04-01",
     "value": {
      "period": "month",
      "slabs": [
       [
        10000,
        0
       ],
       [
        15000,
        110
       ],
       [
        25000,
        130
       ],
       [
        40000,
        150
       ],
       [
        null,
        200
       ]
      ]
     },
     "source": "https://comtax.wb.gov.in/Ptax-Schedule-New_(w.e.f._1-4-2014).pdf",
     "checked": "confirmed"
    },
    {
     "from": "2026-10-01",
     "value": {
      "period": "month",
      "slabs": [
       [
        20000,
        0
       ],
       [
        30000,
        100
       ],
       [
        50000,
        140
       ],
       [
        100000,
        170
       ],
       [
        null,
        208
       ]
      ]
     },
     "source": "https://mercans.com/resources/statutory-alerts/india-west-bengal-professional-tax-revised-rates-1-october-2026/",
     "checked": "secondary"
    }
   ]
  },
  "pt.TN": {
   "label": "Profession tax, Chennai",
   "values": [
    {
     "from": "2026-04-01",
     "value": {
      "period": "half",
      "months": [
       8,
       1
      ],
      "slabs": [
       [
        21000,
        0
       ],
       [
        30000,
        180
       ],
       [
        45000,
        425
       ],
       [
        60000,
        930
       ],
       [
        75000,
        1025
       ],
       [
        null,
        1250
       ]
      ]
     },
     "source": "https://chennaicorporation.gov.in/gcc/pdf/PT_Press_Release.pdf",
     "checked": "confirmed",
     "note": "Greater Chennai only. Other towns set their own."
    }
   ]
  },
  "pt.DL": {
   "label": "Profession tax, Delhi",
   "values": [
    {
     "from": "2026-04-01",
     "value": {
      "period": "month",
      "slabs": [
       [
        null,
        0
       ]
      ]
     },
     "source": "https://satinhr.com/blog/professional-tax-slab-state-wise/",
     "checked": "secondary"
    }
   ]
  },
  "lwf.TS": {
   "label": "Welfare fund, Telangana",
   "values": [
    {
     "from": "2026-04-01",
     "value": {
      "months": [
       12
      ],
      "employee": 2,
      "employer": 5
     },
     "source": "https://calcguru.in/labour-welfare-fund-telangana/",
     "checked": "secondary"
    }
   ]
  },
  "lwf.KA": {
   "label": "Welfare fund, Karnataka",
   "values": [
    {
     "from": "2026-04-01",
     "value": {
      "months": [
       12
      ],
      "employee": 50,
      "employer": 100
     },
     "source": "https://calcguru.in/labour-welfare-fund-karnataka/",
     "checked": "secondary"
    }
   ]
  },
  "lwf.MH": {
   "label": "Welfare fund, Maharashtra",
   "values": [
    {
     "from": "2026-04-01",
     "value": {
      "months": [
       6,
       12
      ],
      "employee": 25,
      "employer": 75
     },
     "source": "https://taxguru.in/corporate-law/maharashtra-labour-welfare-fund-amendment-act-2024-increased-contribution-rates.html",
     "checked": "secondary"
    }
   ]
  },
  "wages.exclusionCap": {
   "label": "Share of pay that may be left out of wages",
   "values": [
    {
     "from": "2025-11-21",
     "value": 0.5,
     "source": "https://www.labour.gov.in/static/uploads/2026/11/da640b1558a315e81e22ce5ac12f463f.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "gratuity.days": {
   "label": "Gratuity, days of wages per year",
   "values": [
    {
     "from": "2025-11-21",
     "value": 15,
     "source": "https://www.labour.gov.in/static/uploads/2026/11/da640b1558a315e81e22ce5ac12f463f.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "gratuity.divisor": {
   "label": "Gratuity, working days in a month",
   "values": [
    {
     "from": "2025-11-21",
     "value": 26,
     "source": "https://casaurabhkhatri.com/analysis/gratuity-new-labour-codes-calculation-fixed-term-employees/",
     "checked": "secondary"
    }
   ]
  },
  "gratuity.minYears": {
   "label": "Years of service before gratuity",
   "values": [
    {
     "from": "2025-11-21",
     "value": 5,
     "source": "https://www.labour.gov.in/static/uploads/2026/11/da640b1558a315e81e22ce5ac12f463f.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "gratuity.ceiling": {
   "label": "Gratuity ceiling",
   "values": [
    {
     "from": "2025-11-21",
     "value": 2000000,
     "source": "https://www.labour.gov.in/static/uploads/2026/01/de4758d5bfeffc456d7de97a801891b0.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "bonus.eligibility": {
   "label": "Bonus: highest monthly wage that qualifies",
   "values": [
    {
     "from": "2025-11-21",
     "value": 21000,
     "source": "https://www.labour.gov.in/static/uploads/2026/09/1f92b29d09af1539e8cbe0c8acb7a52b.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "bonus.calcCeiling": {
   "label": "Bonus: wage it is worked out on",
   "values": [
    {
     "from": "2025-11-21",
     "value": 7000,
     "source": "https://www.labour.gov.in/static/uploads/2026/09/3977906b27b1b53b9b98c245091b0726.pdf",
     "checked": "unconfirmed",
     "note": "The law takes the higher of this and the central minimum wage, which was not looked up."
    }
   ]
  },
  "bonus.rate": {
   "label": "Bonus, lowest rate",
   "values": [
    {
     "from": "2025-11-21",
     "value": 0.0833,
     "source": "https://www.labour.gov.in/static/uploads/2026/12/c04cb2d8b2c5c0cf867ffa37f23f7f43.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "bonus.maxRate": {
   "label": "Bonus, highest rate",
   "values": [
    {
     "from": "2025-11-21",
     "value": 0.2,
     "source": "https://www.labour.gov.in/static/uploads/2026/12/c04cb2d8b2c5c0cf867ffa37f23f7f43.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "hours.day": {
   "label": "Working hours a day",
   "values": [
    {
     "from": "2025-11-21",
     "value": 8,
     "source": "https://www.labour.gov.in/static/uploads/2026/11/da640b1558a315e81e22ce5ac12f463f.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "hours.week": {
   "label": "Working hours a week",
   "values": [
    {
     "from": "2025-11-21",
     "value": 48,
     "source": "https://www.labour.gov.in/static/uploads/2026/12/c04cb2d8b2c5c0cf867ffa37f23f7f43.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "overtime.rate": {
   "label": "Overtime, times normal wages",
   "values": [
    {
     "from": "2025-11-21",
     "value": 2,
     "source": "https://www.labour.gov.in/static/uploads/2026/11/da640b1558a315e81e22ce5ac12f463f.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "maternity.weeks": {
   "label": "Maternity leave, weeks",
   "values": [
    {
     "from": "2025-11-21",
     "value": 26,
     "source": "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2192795&reg=48&lang=2",
     "checked": "confirmed"
    }
   ]
  },
  "paternity.weeks": {
   "label": "Paternity leave, weeks",
   "values": [
    {
     "from": "2026-04-01",
     "value": 0,
     "source": "https://www.khaitanco.com/sites/default/files/2026-03/ERGO%20-%20Maternity%20Leave%20for%20Adoptive%20Mothers%20-%2027%20March%202026.pdf",
     "checked": "unconfirmed",
     "note": "No law found for private employers."
    }
   ]
  },
  "leave.TS.earned": {
   "label": "Earned leave a year, Telangana shops",
   "values": [
    {
     "from": "2026-04-01",
     "value": 15,
     "source": "https://www.indiacode.nic.in/bitstream/123456789/8549/1/act_20_of_1988.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "leave.TS.sick": {
   "label": "Sick leave a year, Telangana shops",
   "values": [
    {
     "from": "2026-04-01",
     "value": 12,
     "source": "https://www.indiacode.nic.in/bitstream/123456789/8549/1/act_20_of_1988.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "leave.TS.casual": {
   "label": "Casual leave a year, Telangana shops",
   "values": [
    {
     "from": "2026-04-01",
     "value": 12,
     "source": "https://www.indiacode.nic.in/bitstream/123456789/8549/1/act_20_of_1988.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "holidays.TS.min": {
   "label": "Paid holidays a year, Telangana shops",
   "values": [
    {
     "from": "2026-04-01",
     "value": 9,
     "source": "https://www.indiacode.nic.in/bitstream/123456789/8549/1/act_20_of_1988.pdf",
     "checked": "confirmed"
    }
   ]
  },
  "holidays.TS.list": {
   "label": "Telangana private sector holidays, 2027",
   "values": [
    {
     "from": "2027-01-01",
     "value": [
      {
       "date": "2027-01-15",
       "name": "Sankranti"
      },
      {
       "date": "2027-01-26",
       "name": "Republic Day"
      },
      {
       "date": "2027-03-10",
       "name": "Ramzan"
      },
      {
       "date": "2027-04-07",
       "name": "Ugadi"
      },
      {
       "date": "2027-05-01",
       "name": "May Day"
      },
      {
       "date": "2027-06-02",
       "name": "Telangana Formation Day"
      },
      {
       "date": "2027-08-15",
       "name": "Independence Day"
      },
      {
       "date": "2027-10-02",
       "name": "Gandhi Jayanti"
      },
      {
       "date": "2027-12-25",
       "name": "Christmas"
      }
     ],
     "source": "https://vrouteshr.com/2026/12/24/telangana-holiday-list-2027/",
     "checked": "secondary"
    }
   ]
  }
 }
};
