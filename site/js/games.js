/* Everything you are likely to edit lives here. Numbers come from stats.js. */
window.ASTRON = {
  contact: {
    // A Discord username has no page to link to, so with only a label the button copies the name.
    // For a server invite, give both: { label: 'discord.gg/astron', url: 'https://discord.gg/astron' }
    discord: { label: 'Endey', url: '' },
    email: 'endexbusiness@gmail.com'
  },
  // The most players in all our games at the same moment. Roblox does not report this, so it is typed in here by hand.
  peakCcu: 12000,
  games: [
    {
      id: 'seal', universe: '10638354731', name: 'Seal A Driveway',
      url: 'https://www.roblox.com/games/120014184236770/Seal-A-Driveway',
      line: 'Pour the sealer, drag the squeegee and turn tired grey asphalt glossy black. Start with one driveway, then buy your own rig and take on the Megamart retail park.',
      alt: ['A worker sealing a driveway beside a Seal A Driveway tanker truck', 'A driveway before and after sealing, seen from the player’s hands', 'A cracked driveway next to the same driveway sealed black', 'Three characters sealing a cracked driveway side by side', 'A squeegee spreading black sealer, seen from the player’s hands']
    },
    {
      id: 'shovel', universe: '10772028115', name: 'Shovel A Driveway',
      url: 'https://www.roblox.com/games/98047140834705/Shovel-A-Driveway',
      line: 'Clear the snow, sell it at the Snow Cruncher and upgrade from a hand shovel to plow trucks, a monster truck and a flamethrower. Snowmen come out after dark.',
      alt: ['An orange snow plow clearing a street at night', 'Two hands pushing a shovel through deep snow', 'A snowy street seen from behind a plow', 'Pushing a red shovel towards a lit house at sunset']
    },
    {
      id: 'paint', universe: '10764404426', name: 'Paint a House',
      url: 'https://www.roblox.com/games/118564698121472/Paint-a-House',
      line: 'Mix any colour you like, load the roller and cover every wall inside and out. Finish the job and the furniture arrives. Go solo or bring a crew.',
      alt: ['A character rolling bright blue paint onto a living room wall', 'A worn wall beside the same wall freshly painted blue', 'A shocked character next to a newly finished window', 'An empty room before and after painting']
    },
    {
      id: 'drink', universe: '10775475434', name: 'Design a Drink',
      url: 'https://www.roblox.com/games/70997673982331/Design-a-Drink',
      line: 'Run a cosy cafe from espresso to latte art. Win over a picky food critic, wait for the secret Golden Guest, and grow from a tiny shop to a rooftop patio.',
      alt: ['A tray of iced drinks decorated with cream and toppings', 'Three panels showing a drink being poured, drawn on and served', 'Latte art of a smiling bear', 'Milk being poured into a green matcha latte']
    },
    {
      id: 'beach', universe: '10738251346', name: 'Clean the Beach',
      url: 'https://www.roblox.com/games/98491176124242/Clean-the-Beach',
      line: 'Rake the shore until every can and bottle is gone, then wash what you dug up and sell it. Four shores, six rarities and more than 100 finds.',
      alt: ['A littered beach beside the same beach raked clean', 'Raking a beach before and after', 'Two characters reacting to a pile of treasure', 'A yellow bulldozer clearing rubbish from a beach']
    }
  ]
};
// Most visited first, so the layout follows the numbers as they change.
window.ASTRON.games.sort((a, b) => window.ASTRON_STATS.games[b.universe].visits - window.ASTRON_STATS.games[a.universe].visits);
