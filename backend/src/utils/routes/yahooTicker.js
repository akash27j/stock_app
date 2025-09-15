const yahooFinance = require('yahoo-finance2').default;

async function findTicker(companyName) {
  try {
    const results = await yahooFinance.search(companyName);
    console.log(results);

    //check if BSE present results quotes
    // const bseResults = results.quotes.filter(quote => quote.exchange === 'BSE');
    // console.log(bseResults);


  } catch (err) {
    console.error(err);
  }
}

findTicker("nilkAmal");