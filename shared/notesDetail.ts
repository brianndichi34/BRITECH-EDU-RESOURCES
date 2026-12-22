/**
 * Detailed student-notes content packs (original BRITECH wording).
 *
 * Each pack gives a sub-strand real subject substance — definition,
 * key words with meanings, causes/factors, effects, lettered subtopics,
 * exam tips and a worked example — written from curriculum facts and
 * terminology. Nothing here is copied from reference notes or websites.
 * Topics without a pack fall back to the subject frames in lessonEngine.
 */

export type NotesSubtopic = { title: string; points: string[] };
export type NotesPack = {
  definition: string;
  terms: Array<[string, string]>;
  causes: string[];
  effects: string[];
  subtopics: NotesSubtopic[];
  examTips: string[];
  worked?: string[];
};

type PackRule = { match: RegExp; subjects?: RegExp; pack: NotesPack };

const P = (pack: NotesPack): NotesPack => pack;

const RULES: PackRule[] = [
  {
    match: /scientific investigation|laboratory safety|lab safety|scientific tools|apparatus/,
    subjects: /science/i,
    pack: P({
      definition: "A scientific investigation is a planned way of finding answers by asking a question, predicting, testing fairly, observing, recording results and drawing a conclusion from evidence.",
      terms: [
        ["hypothesis", "a prediction that can be tested by an investigation"],
        ["variable", "anything that can change in an investigation"],
        ["fair test", "a test where only one variable is changed at a time"],
        ["apparatus", "the equipment used to carry out practical work"],
        ["observation", "information gathered using the senses or instruments"],
        ["conclusion", "the final statement that explains what the results show"],
      ],
      causes: [
        "Accidents happen when learners rush, play in the laboratory, or use apparatus they have not been shown how to handle.",
        "Chemicals harm skin and eyes when they are touched, tasted or smelled directly.",
        "Glassware breaks and cuts when it is heated unevenly or left at the edge of the bench.",
        "Burns occur when flames, hot liquids and heated apparatus are handled without protection.",
        "Unfair tests give wrong conclusions when several variables change at the same time.",
      ],
      effects: [
        "Following safety rules protects learners, the teacher and the apparatus, so practical work can continue.",
        "Careful recording makes results trustworthy and easy to compare and repeat.",
        "A fair test shows clearly whether the changed variable caused the result.",
        "Good conclusions based on evidence help solve real problems at home, on the farm and in the community.",
      ],
      subtopics: [
        { title: "Laboratory safety rules", points: ["Wear protective clothing: apron or lab coat, safety goggles and gloves when handling chemicals.", "Never taste, eat or drink anything in the laboratory.", "Smell a substance by wafting vapour towards the nose with the hand — never put the nose over the container.", "Report every accident, breakage and spill to the teacher at once.", "Wash hands with soap after practical work, and keep bags and stools out of walkways."] },
        { title: "Handling apparatus and chemicals", points: ["Read the label before using any chemical and check the hazard symbols.", "Use a spatula for solids and a measuring cylinder for liquids; never return unused chemicals to the bottle.", "Heat test tubes pointing away from yourself and others.", "Carry glassware with both hands and place it away from the bench edge.", "Switch off burners and taps when they are not in use."] },
        { title: "Steps of a scientific investigation", points: ["Ask a question that can be tested, for example: does the size of a seed affect how fast it germinates?", "Make a hypothesis — a prediction with a reason.", "Plan a fair test: change one variable, measure one result, keep everything else the same.", "Carry out the test, observe carefully and record results in an organised way.", "Draw a conclusion that states whether the hypothesis was supported by the evidence."] },
        { title: "Recording and presenting results", points: ["Record measurements with their units, for example cm, g, °C and seconds.", "Repeat readings and work out an average to reduce the effect of mistakes.", "Present results clearly so another learner can follow and check them.", "Point out any unusual result and suggest a reason for it.", "End with a conclusion linked to the original question, not a new idea."] },
      ],
      examTips: [
        "In an exam, safety answers must name the danger AND the precaution, for example: wear goggles to protect eyes from splashes.",
        "For a fair test, state what is changed, what is measured, and what is kept the same.",
        "A conclusion must refer to the results obtained, not to what you expected.",
      ],
      worked: [
        "Question: does warm water dissolve sugar faster than cold water?",
        "Hypothesis: sugar dissolves faster in warm water because particles move faster when heated.",
        "Fair test: same amount of sugar, same volume of water, same stirring; only the water temperature changes.",
        "Measure the time taken for the sugar to disappear in each beaker and repeat three times.",
        "Conclusion: compare the average times and state whether the hypothesis was supported.",
      ],
    }),
  },
  {
    match: /soil.*(conservation|erosion|pollution)|conserv.*(soil|resource|environment)|land degradation/,
    pack: P({
      definition: "Soil conservation is the protection of soil from being washed or blown away and from losing its fertility, so that it keeps supporting crops, grass and trees.",
      terms: [
        ["soil erosion", "the wearing away and carrying away of topsoil by water or wind"],
        ["topsoil", "the dark, fertile upper layer of soil where most roots grow"],
        ["run-off", "rain water that flows over the surface instead of soaking in"],
        ["contour", "a line joining places of the same height across a slope"],
        ["mulch", "dry grass, leaves or crop remains spread over the soil surface"],
        ["fertility", "the ability of soil to supply plants with nutrients"],
      ],
      causes: [
        "Heavy rain falling on bare soil beats the surface loose and carries topsoil downhill as run-off.",
        "Overgrazing removes grass cover, leaving soil exposed to wind and water.",
        "Cultivating up and down a slope makes furrows that act as channels for fast water.",
        "Cutting trees and burning vegetation removes roots that bind the soil together.",
        "Excess fertiliser, agrochemicals and plastic waste pollute soil and harm soil organisms.",
      ],
      effects: [
        "Loss of fertile topsoil lowers crop yields and threatens food security.",
        "Gullies form, making land hard to cultivate and dangerous for people and animals.",
        "Silt fills rivers, dams and water pans, reducing clean water storage.",
        "Polluted soil produces unsafe food and kills helpful organisms such as earthworms.",
      ],
      subtopics: [
        { title: "Strip cropping", points: ["Crops that cover the ground well, such as sweet potatoes or grass, are grown in bands across the slope.", "The bands alternate with crops that leave more soil bare, such as maize.", "The covered bands slow run-off, so the water drops the soil it was carrying.", "Plant the strips along the contour, never up and down the slope.", "Example: bands of Napier grass between bands of maize on sloping land in Kisii or Nyandarua."] },
        { title: "Grassed waterways", points: ["A grassed waterway is a shallow channel planted with grass where excess rain water flows safely.", "Grass stems slow the water and trap eroded soil particles.", "Roots hold the channel so it is not cut deeper into a gully.", "Keep the waterway clear of rubbish and do not cultivate inside it.", "Cut the grass for fodder instead of uprooting it, so the roots stay in place."] },
        { title: "Stone lines and soil bunds", points: ["Stones, crop remains or heaped soil are arranged in lines across the slope following the contour.", "Each line works like a small wall that traps soil moving downhill.", "Water is held back longer, so more of it soaks into the ground for crops.", "In semi-arid areas this raises soil moisture and improves yields.", "Repair any gap after heavy rain, or water will break through at one weak point."] },
        { title: "Mulching, cover crops and tree planting", points: ["Mulch protects topsoil from raindrop impact and keeps the soil moist.", "As mulch rots, it adds organic matter that improves soil structure and fertility.", "Cover crops such as beans or mucuna shield the soil between main crops.", "Trees and shrubs bind soil with roots and break the force of wind and rain.", "Keep mulch a little away from young stems so they do not rot."] },
      ],
      examTips: [
        "In an exam, name the method, then explain HOW it controls erosion — the explanation earns the second mark.",
        "Link every method to slowing water, covering soil, or binding soil with roots.",
        "Give a local example, for example terraces on steep land or stone lines in dry areas.",
      ],
      worked: [
        "Observe a sloping shamba after rain: note where rills and soil deposits appear.",
        "Mark contour lines across the slope using an A-frame or a water level.",
        "Plant grass strips or build stone lines along the contours, starting from the top.",
        "After the next rains, compare soil trapped above the lines with soil lost below them.",
        "Record the result and repair weak points before the next storm.",
      ],
    }),
  },
  {
    match: /crop|cultivation|planting|seedbed|germinat|weeding|harvest|organic gardening|vegetable|maize|bean/,
    subjects: /agriculture|home science|science|environmental/i,
    pack: P({
      definition: "Crop production is the growing of plants for food, income or other uses, from preparing the land and planting seed to caring for the crop, harvesting and storing the produce.",
      terms: [
        ["seedbed", "soil prepared finely so seeds can germinate and roots can spread"],
        ["germination", "the sprouting of a seed into a young plant"],
        ["spacing", "the distance left between plants and between rows"],
        ["thinning", "removing extra seedlings so the remaining ones grow strongly"],
        ["weeding", "removing unwanted plants that compete with the crop"],
        ["manure", "rotted animal dung and plant remains that feed the soil"],
      ],
      causes: [
        "Good yields depend on healthy seed, fertile soil, enough water and timely operations.",
        "Late planting, poor spacing and delayed weeding reduce the harvest even with good seed.",
        "Pests and diseases spread quickly when crops are crowded, weak or left uninspected.",
        "Harvesting too early or too late lowers quality, quantity and storage life.",
      ],
      effects: [
        "Well-managed crops give food security, income and raw materials for the home and market.",
        "Crop remains feed livestock and return organic matter to the soil.",
        "Poor storage leads to losses from moisture, mould, weevils and rodents.",
        "Growing the same crop on one plot every season exhausts the soil; rotation restores it.",
      ],
      subtopics: [
        { title: "Land preparation", points: ["Clear weeds, stumps and rubbish from the plot before the rains.", "Dig or plough to loosen the soil so roots, air and water can enter easily.", "Break big clods and level the seedbed for even germination.", "Mix in well-rotted manure or compost to feed the soil.", "On slopes, prepare along the contour to control erosion."] },
        { title: "Planting and crop establishment", points: ["Use clean, healthy, certified seed of a variety suited to your area and season.", "Plant at the recommended spacing so each plant gets light, water and nutrients.", "Plant at the correct depth: too deep delays emergence, too shallow dries out.", "Plant when soil moisture is enough for germination, at the start of the rains.", "Fill gaps where seeds failed, and thin crowded seedlings early."] },
        { title: "Crop management", points: ["Weed early and often; weeds steal water, light and nutrients from the crop.", "Water during dry spells, preferably early morning or late afternoon.", "Earth up crops such as maize and potatoes to support stems and cover roots.", "Scout weekly for pests and diseases; remove badly affected plants first.", "Use chemicals only when necessary, at the right dose, with protective clothing."] },
        { title: "Harvesting and storage", points: ["Harvest at correct maturity for the best quality and quantity.", "Handle produce gently; bruises invite rotting and pest attack.", "Dry grains thoroughly before storing them in clean, dry, sealed containers or hermetic bags.", "Store produce off the floor, away from moisture, and inspect it regularly.", "Keep seed for next season separately, labelled with variety and date."] },
      ],
      examTips: [
        "In an exam, follow the order of operations: preparation, planting, management, harvesting, storage.",
        "State the reason for each practice, for example spacing reduces competition for light and water.",
        "Mention safety and hygiene whenever tools or chemicals are involved.",
      ],
      worked: [
        "Measure a small plot and mark rows at the spacing recommended for the crop.",
        "Prepare a fine seedbed and mix in well-rotted manure.",
        "Plant two seeds per hole at the correct depth when the soil is moist.",
        "Thin to one strong seedling per hole and weed before weeds flower.",
        "Record germination, growth and harvest weight to judge the season.",
      ],
    }),
  },
  {
    match: /livestock|poultry|dairy|cattle|goat|sheep|pig|rabbit|bee|fish farm|animal production/,
    pack: P({
      definition: "Livestock production is the rearing of domestic animals such as cattle, goats, sheep, pigs, rabbits, poultry and bees for milk, meat, eggs, honey, income and manure.",
      terms: [
        ["housing", "the shelter that protects animals from weather, predators and thieves"],
        ["fodder", "feed given to animals, such as grass, hay, silage and concentrates"],
        ["vaccination", "giving a vaccine to protect an animal from a specific disease"],
        ["deworming", "giving medicine that removes internal parasites such as worms"],
        ["breeding", "selecting and mating animals to produce better offspring"],
        ["record keeping", "writing down births, feeding, treatment, production and sales"],
      ],
      causes: [
        "Healthy, productive animals need clean housing, balanced feeding, clean water and disease control.",
        "Dirty, crowded housing spreads diseases and parasites quickly.",
        "Poor feeding lowers milk, egg and growth rates even in good breeds.",
        "Missing vaccinations and deworming exposes the whole herd or flock to losses.",
      ],
      effects: [
        "Livestock provide protein foods, income, manure for crops and security for the family.",
        "Manure improves soil fertility, linking animal and crop production.",
        "Diseases such as Newcastle in poultry or foot-and-mouth in cattle can wipe out stock.",
        "Good records help the farmer choose profitable animals and plan breeding.",
      ],
      subtopics: [
        { title: "Housing", points: ["Build housing on well-drained ground, sheltered from strong wind and flooding.", "Provide enough space, ventilation and light for the number of animals.", "Keep the floor dry; wet litter causes disease, especially in poultry.", "Separate young, sick and newly bought animals from the main group.", "Fence the unit to keep out predators and stray animals."] },
        { title: "Feeding and watering", points: ["Give roughage such as grass or hay for bulk and digestion.", "Add concentrates or protein feeds for growth, milk and egg production.", "Provide mineral licks and clean drinking water at all times.", "Feed at regular times and avoid sudden changes in the diet.", "Store feeds dry and away from rats, mould and chemicals."] },
        { title: "Health care", points: ["Vaccinate against common diseases following the veterinary calendar.", "Deworm regularly and control external parasites such as ticks and fleas.", "Isolate sick animals and seek veterinary help early.", "Clean feeders, drinkers and housing regularly to break disease cycles.", "Wash hands and boots after handling sick animals."] },
        { title: "Breeding, records and marketing", points: ["Select breeding animals with good health, growth and production traits.", "Avoid mating closely related animals, which weakens offspring.", "Keep records of births, feeding, treatment, production and sales.", "Sell produce and animals when quality and prices are good.", "Use records to calculate profit and plan the next season."] },
      ],
      examTips: [
        "In an exam, organise answers under housing, feeding, health and breeding.",
        "Always mention clean water, hygiene and vaccination — they appear in almost every marking scheme.",
        "Give the product and its use, for example manure improves soil fertility.",
      ],
      worked: [
        "Inspect the housing: check drainage, ventilation, space and cleanliness.",
        "List the feeds available and balance roughage, protein, minerals and water.",
        "Check vaccination and deworming dates from the record book.",
        "Observe animals for signs of sickness and isolate any that look unwell.",
        "Update records and plan the next management activity.",
      ],
    }),
  },
  {
    match: /nutrition|balanced diet|food groups|nutrient|meal planning|food preparation|cooking|kitchen/,
    pack: P({
      definition: "Nutrition is the study of food and how the body uses it for energy, growth, repair and protection against disease. A balanced diet contains all food groups in the right proportions.",
      terms: [
        ["nutrient", "a substance in food that the body needs, such as protein or vitamins"],
        ["balanced diet", "meals containing energy, body-building and protective foods in right amounts"],
        ["protein", "the nutrient that builds and repairs body tissues"],
        ["carbohydrate", "the nutrient that mainly provides energy"],
        ["vitamins and minerals", "protective nutrients needed in small amounts for health"],
        ["malnutrition", "poor health caused by eating too little, too much or the wrong foods"],
      ],
      causes: [
        "Energy foods such as ugali, rice, potatoes and bread fuel daily activities.",
        "Body-building foods such as beans, milk, eggs, fish and meat build muscles and repair tissues.",
        "Protective foods such as fruits and vegetables provide vitamins, minerals and fibre.",
        "Eating only one food group, or too much sugar, salt and fat, causes malnutrition and lifestyle diseases.",
      ],
      effects: [
        "A balanced diet supports growth, strong bones, good eyesight and resistance to disease.",
        "Lack of protein in children causes poor growth and weak muscles.",
        "Lack of iron causes anaemia; lack of vitamin A harms eyesight.",
        "Safe food preparation prevents food poisoning and stomach diseases.",
      ],
      subtopics: [
        { title: "Energy-giving foods", points: ["Carbohydrates from cereals, roots, tubers and bananas are the main energy source.", "Fats and oils from nuts, avocado and cooking oil give concentrated energy.", "Active people and growing children need more energy foods.", "Too much energy food without activity leads to obesity.", "Examples: ugali and sukuma wiki, rice and beans, boiled sweet potatoes."] },
        { title: "Body-building foods", points: ["Proteins build muscles, blood, skin and hair, and repair worn-out tissues.", "Animal proteins include milk, eggs, fish, meat and chicken.", "Plant proteins include beans, peas, lentils, soya and groundnuts.", "Children, pregnant mothers and sick people recovering need extra protein.", "Combine cereals with legumes, for example rice and beans, for better protein quality."] },
        { title: "Protective foods", points: ["Fruits and vegetables provide vitamins that protect against disease.", "Minerals such as calcium build bones and teeth; iron builds blood.", "Fibre from vegetables, fruits and whole grains helps digestion.", "Eat fruits and vegetables of different colours every day.", "Wash raw fruits and vegetables in clean water before eating."] },
        { title: "Safe food preparation", points: ["Wash hands, utensils and surfaces before handling food.", "Cook food thoroughly and serve it hot; reheat leftovers properly.", "Store raw and cooked foods separately to avoid contamination.", "Keep food covered and away from flies, dust and chemicals.", "Use clean water for cooking and drinking; boil or treat doubtful water."] },
      ],
      examTips: [
        "In an exam, name the food group, give two examples, then state its function.",
        "Plan meals with all three groups: energy, body-building and protective foods.",
        "Mention hygiene and safe storage in every food preparation answer.",
      ],
      worked: [
        "Plan a lunch: ugali (energy), beans (body-building), sukuma wiki and a banana (protective).",
        "Wash hands and vegetables; prepare ingredients before lighting the jiko or cooker.",
        "Cook beans until soft, then ugali, then vegetables briefly to keep vitamins.",
        "Serve hot on clean plates and cover any remaining food.",
        "Wash utensils and store leftovers safely for the next meal.",
      ],
    }),
  },
  {
    match: /hygiene|sanitation|waste management|disease|health practices|hand washing|latrine|toilet/,
    pack: P({
      definition: "Hygiene and sanitation are practices that keep our bodies, homes, school and environment clean so that germs cannot spread and cause disease.",
      terms: [
        ["germs", "tiny living things, such as bacteria and viruses, that cause disease"],
        ["sanitation", "safe disposal of human waste and keeping surroundings clean"],
        ["contamination", "making something dirty or unsafe by adding germs or harmful substances"],
        ["latrine", "a toilet structure for safe disposal of human waste"],
        ["waste segregation", "sorting waste into groups such as organic, plastic and metal"],
        ["recycling", "processing used materials into new useful products"],
      ],
      causes: [
        "Germs spread through dirty hands, unsafe water, flies, uncovered food and open defecation.",
        "Stagnant water breeds mosquitoes that spread malaria.",
        "Poorly disposed waste attracts flies and rats and pollutes soil and water.",
        "Sharing personal items and coughing without covering the mouth spreads infections.",
      ],
      effects: [
        "Good hygiene prevents diarrhoea, cholera, typhoid, skin infections and worms.",
        "Clean surroundings reduce malaria, bad smells and blocked drainage.",
        "Healthy learners attend school regularly and concentrate better.",
        "Recycling and composting turn waste into income and manure.",
      ],
      subtopics: [
        { title: "Personal hygiene", points: ["Wash hands with soap after the toilet, before eating and after handling waste.", "Bathe daily, brush teeth, and keep nails short and clean.", "Wear clean clothes and wash handkerchiefs regularly.", "Cover the mouth and nose when coughing or sneezing.", "Do not share toothbrushes, towels or razors."] },
        { title: "Safe water and food", points: ["Drink boiled, filtered or treated water from a clean, covered container.", "Use a clean cup with a handle to draw water; do not dip hands in storage vessels.", "Wash fruits and vegetables, cook food well and keep it covered.", "Wash utensils with soap and dry them on a clean rack.", "Keep animals away from cooking and eating areas."] },
        { title: "Toilets and waste disposal", points: ["Use a latrine or toilet always; never defecate in the open.", "Keep toilets clean, with a lid, water and soap or ash nearby.", "Segregate waste: compost organic waste, recycle plastic and metal, burn or bury the rest safely.", "Drain stagnant water and clear bushes around homes to control mosquitoes.", "Use dustbins at school and in public places."] },
        { title: "Keeping the environment clean", points: ["Sweep compounds and classrooms and dispose of litter properly.", "Plant trees and grass to reduce dust and erosion.", "Join community clean-up activities and encourage others to participate.", "Report burst pipes, blocked drains and overflowing toilets.", "Protect water sources from washing, grazing and waste dumping."] },
      ],
      examTips: [
        "In an exam, link each practice to the disease or problem it prevents.",
        "Hand washing with soap, safe water and proper toilet use are key marking points.",
        "Give examples from home and school, not only definitions.",
      ],
    }),
  },
  {
    match: /\bcell\b|cells|microscope|organism|tissue|organ system/,
    subjects: /science|biology/i,
    pack: P({
      definition: "A cell is the smallest unit of a living organism that can carry out life processes. Most cells are too small to see with the naked eye.",
      terms: [
        ["cell membrane", "the thin layer that controls what enters and leaves the cell"],
        ["cytoplasm", "the jelly-like substance where most cell activities happen"],
        ["nucleus", "the control centre containing genetic material"],
        ["chloroplast", "the part of plant cells that traps sunlight for making food"],
        ["cell wall", "the strong outer layer that supports and protects plant cells"],
        ["vacuole", "a storage sac containing cell sap, large in plant cells"],
      ],
      causes: [
        "Cells are specialised: each type is shaped and equipped for a particular job.",
        "Red blood cells carry oxygen; root hair cells absorb water and mineral salts.",
        "Plant cells make food by photosynthesis, so they contain chloroplasts.",
        "Cells obtain energy by respiration, breaking down food substances in the cytoplasm.",
      ],
      effects: [
        "Similar cells form tissues, tissues form organs, and organs form systems.",
        "Damage to cells by disease, poison or lack of water affects the whole organism.",
        "Understanding cells helps in medicine, farming and food production.",
        "Studying cells helps scientists understand health, growth and disease.",
      ],
      subtopics: [
        { title: "Cell membrane and cytoplasm", points: ["The cell membrane surrounds the cell and controls movement of substances in and out.", "It is partially permeable: some substances pass through, others do not.", "Cytoplasm is jelly-like and holds the other cell parts.", "Most chemical reactions of the cell happen in the cytoplasm.", "Remember: membrane is the gatekeeper of the cell."] },
        { title: "Nucleus", points: ["The nucleus is usually the largest and darkest part of the cell.", "It contains genetic material carrying inherited characteristics.", "It controls growth, repair and reproduction of the cell.", "Without a nucleus, most cells cannot live for long.", "Mature red blood cells have no nucleus, leaving more room for haemoglobin."] },
        { title: "Parts found in plant cells", points: ["The cell wall is made of cellulose and gives the plant cell a fixed shape.", "Chloroplasts contain chlorophyll, which traps sunlight for photosynthesis.", "A large central vacuole stores cell sap and keeps the cell firm.", "Animal cells have no cell wall, no chloroplasts and only small vacuoles.", "This is why plants can make their own food but animals cannot."] },
        { title: "Cells, tissues and organs", points: ["Similar cells working together form a tissue, for example muscle tissue.", "Different tissues working together form an organ, such as a leaf, heart or root.", "Organs working together form a system, for example the digestive system.", "A whole living thing is an organism made of many systems working together.", "In an exam, give the order correctly: cell, tissue, organ, system, organism."] },
      ],
      examTips: [
        "In an exam, draw large, neat, labelled diagrams with a sharp pencil — no shading.",
        "State the function of each part, not only its name.",
        "Compare plant and animal cells in a clear table of differences.",
      ],
      worked: [
        "Peel a thin layer from an onion and mount it on a slide with a drop of water.",
        "Lower the cover slip gently to avoid air bubbles.",
        "Observe under low power, then high power, and draw the cells you see.",
        "Label the cell wall, cytoplasm, nucleus and vacuole.",
        "Compare your drawing with a cheek cell: which parts are missing, and why?",
      ],
    }),
  },
  {
    match: /force|friction|motion|speed|gravity|magnet|lever|machine|pressure/,
    subjects: /science|physics|pre-technical/i,
    pack: P({
      definition: "A force is a push or a pull. Forces can start or stop movement, change speed or direction, or change the shape of an object.",
      terms: [
        ["friction", "the force that opposes movement between surfaces in contact"],
        ["gravity", "the force that pulls objects towards the Earth"],
        ["magnetism", "the force of attraction or repulsion from a magnet"],
        ["lever", "a simple machine with a bar turning about a fixed point, the fulcrum"],
        ["effort", "the force applied to a machine to move a load"],
        ["load", "the weight or resistance that a machine must move"],
      ],
      causes: [
        "Pushing, pulling, gravity, friction and magnetism are common forces in daily life.",
        "Friction increases on rough surfaces and decreases on smooth or oiled surfaces.",
        "Heavier objects need greater force to move them the same distance.",
        "Levers multiply effort when the effort arm is longer than the load arm.",
      ],
      effects: [
        "Friction helps us walk, grip and brake, but wears out tyres and machine parts.",
        "Gravity keeps us on the ground and makes objects fall downwards.",
        "Simple machines make work easier by multiplying force or changing its direction.",
        "Unbalanced forces cause objects to accelerate, slow down or turn.",
      ],
      subtopics: [
        { title: "Effects of forces", points: ["A force can start a stationary object moving, for example kicking a ball.", "It can stop a moving object, for example brakes stopping a bicycle.", "It can change speed or direction, for example a goalkeeper deflecting a shot.", "It can change shape, for example squeezing clay or stretching a rubber band.", "Force is measured in newtons (N) using a spring balance."] },
        { title: "Friction", points: ["Friction acts opposite to the direction of movement.", "Rough surfaces and heavy loads increase friction.", "Oil, grease, ball bearings and smooth surfaces reduce friction.", "Friction is useful in walking, writing, gripping and braking.", "Friction is a nuisance when it wears out shoes, tyres and machine parts."] },
        { title: "Gravity and magnetism", points: ["Gravity pulls everything towards the centre of the Earth.", "It gives objects weight and makes water flow downhill.", "Magnets attract iron, steel, nickel and cobalt.", "Like poles repel and unlike poles attract.", "Magnets are used in compasses, motors, speakers and fridge doors."] },
        { title: "Levers and simple machines", points: ["A lever turns about a fulcrum; effort moves the load.", "Examples: crowbar, seesaw, wheelbarrow, bottle opener and pair of scissors.", "A longer effort arm makes the load easier to lift.", "Other simple machines include pulleys, inclined planes, wedges, screws and wheels.", "Machines do not create energy; they make work easier and safer."] },
      ],
      examTips: [
        "In an exam, always state the direction of a force and its effect.",
        "For friction questions, give one useful and one harmful effect with examples.",
        "Label fulcrum, effort and load on every lever diagram.",
      ],
      worked: [
        "Pull a block across a smooth table with a spring balance and record the force.",
        "Repeat on sandpaper and compare the readings.",
        "Add oil or rollers and measure again.",
        "Conclude: rougher surfaces produce more friction.",
        "Apply the idea: why do lorry tyres have deep treads?",
      ],
    }),
  },
  {
    match: /electric|circuit|current|voltage|battery|bulb|conductor|insulator|energy/,
    subjects: /science|physics|pre-technical/i,
    pack: P({
      definition: "Electricity is a form of energy carried by electric current through conductors. A complete circuit is a closed path that allows current to flow from a source, through components, and back.",
      terms: [
        ["conductor", "a material that allows electric current to pass, such as copper"],
        ["insulator", "a material that does not allow current to pass, such as plastic or rubber"],
        ["circuit", "a complete closed path for electric current"],
        ["switch", "a device that opens or closes a circuit"],
        ["cell / battery", "the source that pushes current around the circuit"],
        ["fuse", "a safety wire that melts and breaks the circuit when current is too high"],
      ],
      causes: [
        "Current flows only when the circuit is complete and the switch is on.",
        "Adding more cells increases brightness; adding more bulbs in series dims each bulb.",
        "Broken wires, loose connections and flat cells stop circuits working.",
        "Overloading sockets and damaged insulation cause overheating and fire.",
      ],
      effects: [
        "Electricity lights homes, runs machines, pumps water and powers communication.",
        "Solar panels convert sunlight into electricity for homes and schools.",
        "Electric shocks and fires occur when safety rules are ignored.",
        "Saving electricity reduces bills and protects the environment.",
      ],
      subtopics: [
        { title: "Parts of a simple circuit", points: ["A cell or battery is the source of electrical energy.", "Wires made of copper carry current; plastic coating insulates them.", "A bulb, motor or buzzer changes electrical energy into light, movement or sound.", "A switch controls the flow of current.", "All parts must be connected in a complete loop."] },
        { title: "Conductors and insulators", points: ["Metals such as copper, aluminium and iron are good conductors.", "Plastic, rubber, wood, glass and dry cloth are insulators.", "Water with impurities conducts electricity, which is why wet hands are dangerous near sockets.", "Insulators protect us on plug covers, handles and wire coatings.", "Test materials safely with a low-voltage cell and bulb, never mains electricity."] },
        { title: "Series and parallel circuits", points: ["In series, components follow one path; one break stops everything.", "Bulbs in series share voltage, so each is dimmer.", "In parallel, each branch has its own path; one bulb can go off while others stay on.", "Home lighting is wired in parallel so rooms work independently.", "Christmas lights and torches show both arrangements in daily life."] },
        { title: "Electrical safety", points: ["Never touch sockets or wires with wet hands.", "Do not overload one socket with many appliances.", "Replace damaged cables and plugs; do not use bare wires.", "Keep water away from electrical appliances.", "Switch off and unplug appliances when not in use, and during lightning storms."] },
      ],
      examTips: [
        "In an exam, draw circuits with a ruler and correct symbols, and label every part.",
        "Explain brightness changes using voltage sharing, not guesswork.",
        "Safety points earn marks: insulation, fuses, dry hands and no overloading.",
      ],
      worked: [
        "Connect a cell, switch and bulb with wires to make a complete circuit.",
        "Close the switch: the bulb lights. Open it: the bulb goes off.",
        "Add a second bulb in series and observe the brightness change.",
        "Reconnect the bulbs in parallel and compare brightness and independence.",
        "Record results and state which arrangement suits home lighting, with a reason.",
      ],
    }),
  },
  {
    match: /water cycle|weather|climate|rainfall|season|atmosphere|cloud/,
    pack: P({
      definition: "The water cycle is the continuous movement of water between the Earth's surface and the atmosphere through evaporation, condensation, precipitation and collection.",
      terms: [
        ["evaporation", "liquid water changing into water vapour when heated"],
        ["condensation", "water vapour cooling and changing back into tiny liquid droplets"],
        ["precipitation", "water falling from clouds as rain, hail or snow"],
        ["collection", "water gathering in rivers, lakes, oceans and underground"],
        ["transpiration", "water vapour released from plant leaves"],
        ["weather", "the condition of the atmosphere at a place over a short time"],
      ],
      causes: [
        "The sun heats water in oceans, lakes, rivers and soil, causing evaporation.",
        "Rising vapour cools and condenses around dust particles to form clouds.",
        "Droplets grow heavy and fall as precipitation.",
        "Mountains, large water bodies, altitude and distance from the equator influence local climate.",
      ],
      effects: [
        "The water cycle replenishes rivers, lakes and underground water.",
        "Rainfall patterns decide planting seasons and crop choices for farmers.",
        "Too much rain causes floods and erosion; too little causes drought.",
        "Weather forecasts help farmers, pilots, fishermen and families plan safely.",
      ],
      subtopics: [
        { title: "Evaporation and transpiration", points: ["Heat from the sun turns surface water into invisible water vapour.", "Plants release vapour from leaves through transpiration.", "Wind and high temperatures increase the rate of evaporation.", "Wet clothes dry faster on a hot, windy day for the same reason.", "Evaporation also cools surfaces, for example sweat cooling the body."] },
        { title: "Condensation and clouds", points: ["Rising air cools, and vapour condenses into tiny droplets.", "Millions of droplets together form clouds and fog.", "Dew forms when vapour condenses on cool surfaces at night.", "Cloud types and darkness can warn of coming rain.", "Condensation on a cold bottle shows the same process at home."] },
        { title: "Precipitation and collection", points: ["Precipitation falls as rain, hail or snow when droplets become heavy.", "Some water runs into rivers and lakes; some soaks into the ground.", "Underground water feeds wells, springs and boreholes.", "Plants absorb soil water through roots and release some by transpiration.", "The cycle repeats continuously; water is recycled, not created."] },
        { title: "Weather recording", points: ["A rain gauge measures rainfall in millimetres.", "A thermometer measures temperature in degrees Celsius.", "A wind vane shows wind direction; an anemometer measures wind speed.", "Records over many years describe the climate of a place.", "Farmers use forecasts to decide planting, spraying and harvesting times."] },
      ],
      examTips: [
        "In an exam, name each stage and the energy source: the sun drives the cycle.",
        "Distinguish weather (short term) from climate (long-term pattern).",
        "Link rainfall to farming decisions in your local area.",
      ],
    }),
  },
  {
    match: /ecosystem|food chain|food web|habitat|adaptation|living things|environment|pollution|conservation of.*(wildlife|environment)/,
    subjects: /science|biology|social|environmental/i,
    pack: P({
      definition: "An ecosystem is a community of living things interacting with each other and with their non-living environment, such as air, water, soil and sunlight.",
      terms: [
        ["producer", "a green plant that makes its own food by photosynthesis"],
        ["consumer", "an animal that feeds on plants or other animals"],
        ["decomposer", "an organism such as bacteria or fungi that breaks down dead matter"],
        ["habitat", "the natural home where a plant or animal lives"],
        ["adaptation", "a feature that helps an organism survive in its habitat"],
        ["pollution", "harmful substances introduced into air, water or soil"],
      ],
      causes: [
        "Sunlight energy enters ecosystems through producers during photosynthesis.",
        "Animals depend on plants directly or indirectly for food.",
        "Decomposers recycle nutrients from dead organisms back into the soil.",
        "Deforestation, pollution and overhunting disturb the balance of ecosystems.",
      ],
      effects: [
        "Food chains show how energy flows from producers to consumers.",
        "Removing one species affects all others linked to it in the food web.",
        "Healthy ecosystems provide clean air, water, food and climate regulation.",
        "Polluted rivers and air harm human health and kill aquatic life.",
      ],
      subtopics: [
        { title: "Food chains", points: ["A food chain shows who eats whom, starting with a producer.", "Example: grass → grasshopper → frog → snake → eagle.", "Arrows point in the direction of energy flow, towards the eater.", "Herbivores eat plants; carnivores eat other animals; omnivores eat both.", "Energy is lost at each level, so chains rarely have many links."] },
        { title: "Food webs and balance", points: ["A food web is many food chains joined together.", "Most animals eat more than one type of food, giving them alternatives.", "Predators control prey numbers, preventing overgrazing.", "If one species disappears, others increase or starve.", "Protecting habitats protects the whole web, not single species only."] },
        { title: "Adaptations", points: ["Camels store fat in humps and conserve water in deserts.", "Fish have gills, fins and streamlined bodies for life in water.", "Cactus plants have thick stems and spines to reduce water loss.", "Birds of prey have sharp talons and keen eyesight for hunting.", "Adaptations match the habitat: water, desert, forest or grassland."] },
        { title: "Caring for the environment", points: ["Plant and protect trees; avoid unnecessary burning and cutting.", "Dispose of waste properly and recycle plastic, metal and glass.", "Protect rivers and wetlands from pollution and encroachment.", "Use resources wisely: save water and energy at home and school.", "Support wildlife conservation in parks, reserves and community conservancies."] },
      ],
      examTips: [
        "In an exam, draw food chain arrows pointing to the eater — reversed arrows lose marks.",
        "Name the producer first in every food chain.",
        "Link each adaptation to how it helps survival in that habitat.",
      ],
    }),
  },
  {
    match: /human body|digestive|respiratory|circulatory|skeleton|muscle|sense|senses|reproductive|blood|heart|lung/,
    subjects: /science|biology/i,
    pack: P({
      definition: "The human body is organised into systems — digestive, respiratory, circulatory, skeletal, muscular and others — that work together to keep us alive and healthy.",
      terms: [
        ["digestion", "breaking food into small soluble substances the body can absorb"],
        ["respiration", "releasing energy from food using oxygen in body cells"],
        ["circulation", "movement of blood around the body pumped by the heart"],
        ["skeleton", "the framework of bones supporting and protecting the body"],
        ["muscle", "tissue that contracts to produce movement"],
        ["sense organ", "a part such as the eye or ear that detects changes around us"],
      ],
      causes: [
        "Food is chewed, mixed with juices and broken down as it passes through the alimentary canal.",
        "Breathing brings oxygen into the lungs and removes carbon dioxide.",
        "The heart pumps blood carrying oxygen, food, water and waste around the body.",
        "Bones and muscles work as levers to produce movement.",
      ],
      effects: [
        "Good nutrition, exercise, rest and hygiene keep body systems healthy.",
        "Smoking damages lungs and heart; alcohol harms the liver and brain.",
        "Regular exercise strengthens muscles, bones, heart and lungs.",
        "Illness in one system affects the whole body, for example anaemia causes tiredness.",
      ],
      subtopics: [
        { title: "Digestive system", points: ["Digestion begins in the mouth where teeth chew and saliva softens food.", "The stomach churns food and mixes it with acidic juices.", "In the small intestine, digested food is absorbed into the blood.", "The large intestine absorbs water; undigested waste leaves as faeces.", "Fibre, water and regular meals keep digestion healthy."] },
        { title: "Respiratory system", points: ["Air enters through the nose, where it is filtered, warmed and moistened.", "It passes through the trachea into the lungs and tiny air sacs called alveoli.", "Oxygen passes into the blood; carbon dioxide passes out to be breathed out.", "The diaphragm and rib muscles control breathing movements.", "Avoid smoking and dusty, smoky air to protect the lungs."] },
        { title: "Circulatory system", points: ["The heart is a muscular pump with four chambers.", "Arteries carry blood away from the heart; veins return blood to it.", "Capillaries deliver oxygen and food to cells and collect wastes.", "Red blood cells carry oxygen; white blood cells fight disease; platelets help clotting.", "Exercise, balanced diet and avoiding smoking keep the heart healthy."] },
        { title: "Skeleton, muscles and senses", points: ["Bones support the body, protect organs and, with muscles, enable movement.", "Joints allow movement; ligaments join bones and tendons join muscles to bones.", "Muscles work in pairs: when one contracts, the other relaxes.", "Eyes, ears, nose, tongue and skin detect light, sound, smell, taste and touch.", "Calcium, vitamin D, exercise and good posture keep bones strong."] },
      ],
      examTips: [
        "In an exam, trace the path: food through digestion, air through breathing, blood through circulation.",
        "Give the function of each organ, not only its name.",
        "Health points: diet, exercise, hygiene and avoiding smoking earn marks.",
      ],
    }),
  },
  {
    match: /matter|mixture|separation|dissolv|solution|states of|solid|liquid|gas|acid|alkali|chemical/,
    subjects: /science|chemistry/i,
    pack: P({
      definition: "Matter is anything that has mass and occupies space. It exists mainly as solids, liquids and gases, and mixtures of substances can be separated by physical methods.",
      terms: [
        ["mixture", "two or more substances combined but not chemically joined"],
        ["dissolve", "to mix completely with a liquid to form a solution"],
        ["solute", "the substance that dissolves, such as salt"],
        ["solvent", "the liquid that dissolves the solute, such as water"],
        ["filtration", "separating insoluble solids from a liquid using a filter"],
        ["evaporation", "heating a solution so the liquid escapes, leaving the solid"],
      ],
      causes: [
        "Particles in solids are tightly packed; in liquids they slide; in gases they move freely.",
        "Heating can melt solids and boil liquids; cooling reverses these changes.",
        "Some substances dissolve in water, others do not — this difference allows separation.",
        "Magnetism, size, density and boiling point differences also separate mixtures.",
      ],
      effects: [
        "Separation methods give us clean water, salt, flour and cooking oil.",
        "Understanding states of matter explains cooking, weather and storage of gases.",
        "Acids and alkalis must be handled carefully to avoid burns and poisoning.",
        "Indicators such as litmus and hibiscus extract show whether a substance is acidic or alkaline.",
      ],
      subtopics: [
        { title: "States of matter", points: ["Solids have fixed shape and volume; particles vibrate in fixed positions.", "Liquids have fixed volume but take the shape of their container.", "Gases fill their container completely and can be compressed.", "Melting, freezing, boiling and condensation are changes of state.", "Example: ice melts to water, and water boils to steam."] },
        { title: "Dissolving and solutions", points: ["A solution forms when a solute dissolves in a solvent.", "Stirring, heating and crushing the solute speed up dissolving.", "A saturated solution can dissolve no more solute at that temperature.", "Salt, sugar and some medicines dissolve in water; sand and oil do not.", "Dissolving is reversible: evaporate the water to recover the solute."] },
        { title: "Separating mixtures", points: ["Sieving separates by particle size, for example flour from husks.", "Filtration separates insoluble solids, for example sand from water.", "Evaporation recovers dissolved solids, for example salt from sea water.", "A magnet removes iron filings from sand or flour.", "Decanting and separating funnels separate immiscible liquids such as oil and water."] },
        { title: "Acids, alkalis and safety", points: ["Acids taste sour, for example lemon juice and vinegar; alkalis feel soapy, such as ash water.", "Litmus turns red in acid and blue in alkali.", "Never taste unknown substances in the laboratory.", "Wear eye protection and wash spills off skin with plenty of water.", "Store chemicals labelled, upright and away from food and children."] },
      ],
      examTips: [
        "In an exam, choose the separation method from the property difference and state that property.",
        "Name solute, solvent and solution correctly in dissolving questions.",
        "Safety and indicator colour changes are common marking points.",
      ],
      worked: [
        "Mix sand and salt, add water and stir until the salt dissolves.",
        "Filter: sand stays on the filter paper, salt solution passes through.",
        "Evaporate the filtrate gently to recover salt crystals.",
        "Dry the sand and compare masses with the starting mixture.",
        "State the property used at each step: solubility, then evaporation.",
      ],
    }),
  },
  {
    match: /fraction|decimal|percentage|percent/,
    subjects: /math/i,
    pack: P({
      definition: "A fraction is part of a whole divided into equal parts. Decimals and percentages are other ways of writing fractions: 1/2 = 0.5 = 50%.",
      terms: [
        ["numerator", "the top number of a fraction: parts taken"],
        ["denominator", "the bottom number: equal parts the whole is divided into"],
        ["equivalent fractions", "fractions with the same value, such as 1/2 and 2/4"],
        ["mixed number", "a whole number with a fraction, such as 2 3/4"],
        ["percentage", "a fraction out of 100, written with the % sign"],
        ["decimal place", "position after the decimal point: tenths, hundredths, thousandths"],
      ],
      causes: [
        "Fractions only make sense when parts are equal; unequal parts cannot be named as fractions of the whole.",
        "Multiplying numerator and denominator by the same number keeps the value unchanged.",
        "Percentages compare quantities fairly because every percentage is out of 100.",
        "Decimals follow place value: each place is ten times smaller than the one before.",
      ],
      effects: [
        "Fractions are used in sharing food, measuring ingredients and dividing land.",
        "Percentages appear in discounts, interest, examination scores and statistics.",
        "Decimals are used in money, measurement and sports timings.",
        "Converting between fractions, decimals and percentages helps choose the easiest form.",
      ],
      subtopics: [
        { title: "Meaning of a fraction", points: ["In 3/4, the whole is divided into 4 equal parts and 3 are taken.", "Equivalent fractions: multiply or divide top and bottom by the same number.", "Example: 1/2 = 2/4 = 3/6 = 50/100.", "Simplify by dividing numerator and denominator by their common factor.", "Always check parts are equal before naming a fraction."] },
        { title: "Comparing and ordering", points: ["Make denominators the same, then compare numerators.", "Example: 3/4 = 6/8 and 5/8, so 3/4 is greater than 5/8.", "On a number line, fractions further right are greater.", "For decimals, compare place by place from the left: 0.7 > 0.65.", "Convert to percentages when comparing scores or discounts."] },
        { title: "Operations on fractions", points: ["Add or subtract only after denominators are made the same.", "Multiply: numerator × numerator, denominator × denominator.", "Divide: turn the second fraction upside down, then multiply.", "Change mixed numbers to improper fractions before multiplying or dividing.", "Simplify the final answer and check it is sensible."] },
        { title: "Percentages and decimals in daily life", points: ["To find a percentage of a quantity, write it as a fraction of 100 and multiply.", "Example: 20% of KSh 500 = 20/100 × 500 = KSh 100.", "Discount = percentage reduction; sale price = marked price − discount.", "Simple interest = principal × rate × time ÷ 100.", "Money decimals: KSh 12.50 means 12 shillings and 50 cents."] },
      ],
      examTips: [
        "In an exam, show the common denominator step — it carries method marks.",
        "Simplify final answers and include units such as KSh, kg or cm.",
        "Estimate first: if your fraction answer is bigger than the whole, recheck.",
      ],
      worked: [
        "Work out 3/4 + 1/8. Common denominator is 8.",
        "3/4 = 6/8, so 6/8 + 1/8 = 7/8.",
        "Check: 7/8 is less than 1 and greater than 3/4, so it is sensible.",
        "Percentage check: 7/8 = 87.5%.",
        "Answer: 7/8.",
      ],
    }),
  },
  {
    match: /algebra|equation|inequalit|expression|unknown/,
    subjects: /math/i,
    pack: P({
      definition: "Algebra uses letters to stand for unknown or changing numbers. An equation states that two expressions are equal, and we solve it by finding the value of the unknown.",
      terms: [
        ["variable", "a letter standing for an unknown or changing number"],
        ["term", "a part of an expression separated by + or − signs"],
        ["coefficient", "the number multiplying a variable, such as 3 in 3x"],
        ["constant", "a term with a fixed value, containing no variable"],
        ["equation", "a statement that two expressions are equal"],
        ["inequality", "a statement using <, >, ≤ or ≥ instead of equals"],
      ],
      causes: [
        "Letters let us write general rules, for example perimeter of a square P = 4s.",
        "Like terms have the same variable and power, so they can be collected together.",
        "Balancing an equation means doing the same operation to both sides.",
        "Inverse operations undo each other: addition undoes subtraction, division undoes multiplication.",
      ],
      effects: [
        "Algebra solves problems about money, age, distance and sharing fairly.",
        "Formulae in science and business are written in algebraic form.",
        "Inequalities describe ranges, such as pass marks or safe loads.",
        "Substitution checks whether a solution truly satisfies the equation.",
      ],
      subtopics: [
        { title: "Algebraic expressions", points: ["3x + 5 has two terms: 3x and 5; the coefficient of x is 3.", "Collect like terms: 4a + 3b + 2a = 6a + 3b.", "Unlike terms, such as 2x and 2y, cannot be combined.", "Expanding brackets: 3(x + 4) = 3x + 12.", "Factorising reverses expanding: 6x + 9 = 3(2x + 3)."] },
        { title: "Solving linear equations", points: ["Keep the equation balanced: do the same to both sides.", "Undo addition/subtraction first, then multiplication/division.", "Example: 2x + 5 = 17 → 2x = 12 → x = 6.", "Check by substitution: 2(6) + 5 = 17. Correct.", "Write each step on a new line so errors are easy to find."] },
        { title: "Forming equations from words", points: ["Choose a letter for the unknown and state what it represents.", "Translate words carefully: '5 more than x' is x + 5; 'twice x' is 2x.", "Form the equation, solve it, then answer in words with units.", "Example: three exercise books cost KSh 180; 3b = 180, so one book is KSh 60.", "Check the answer against the story, not only the equation."] },
        { title: "Inequalities", points: ["< means less than, > greater than, ≤ less than or equal to, ≥ greater than or equal to.", "Solve inequalities like equations, keeping the sign direction.", "Multiplying or dividing by a negative number reverses the inequality sign.", "Show solutions on a number line with open or closed circles.", "Example: x + 3 > 10 gives x > 7."] },
      ],
      examTips: [
        "In an exam, show balancing steps; method marks are awarded even if arithmetic slips.",
        "Always substitute back to check your solution.",
        "State what your letter represents in word problems.",
      ],
      worked: [
        "Solve 2x + 5 = 17.",
        "Subtract 5 from both sides: 2x = 12.",
        "Divide both sides by 2: x = 6.",
        "Check: 2 × 6 + 5 = 17. Correct.",
        "Answer: x = 6.",
      ],
    }),
  },
  {
    match: /geometry|shape|angle|triangle|circle|perimeter|area|volume|pythagoras|polygon|symmetry/,
    subjects: /math/i,
    pack: P({
      definition: "Geometry is the study of shapes, sizes, angles and space. Perimeter is distance around a shape, area is surface covered, and volume is space occupied by a solid.",
      terms: [
        ["perimeter", "the total distance around a plane shape"],
        ["area", "the amount of surface a shape covers, in square units"],
        ["volume", "the space a solid occupies, in cubic units"],
        ["angle", "the amount of turn between two lines, measured in degrees"],
        ["radius", "distance from the centre of a circle to its edge"],
        ["diameter", "distance across a circle through the centre; twice the radius"],
      ],
      causes: [
        "Angles on a straight line add to 180°; angles around a point add to 360°.",
        "Angles in a triangle add to 180°; a right angle is exactly 90°.",
        "Area formulas count unit squares covering a shape.",
        "In a right-angled triangle, Pythagoras' theorem links the three sides.",
      ],
      effects: [
        "Geometry is used in building, farming plots, tailoring, art and navigation.",
        "Perimeter decides fencing and edging; area decides seeds, tiles and paint.",
        "Volume decides water storage, grain stores and packaging.",
        "Accurate diagrams prevent costly mistakes in construction.",
      ],
      subtopics: [
        { title: "Angles", points: ["Acute angles are less than 90°; right angles equal 90°; obtuse angles are between 90° and 180°.", "Angles on a straight line sum to 180°; around a point, 360°.", "Vertically opposite angles are equal.", "Angles in a triangle sum to 180°; in a quadrilateral, 360°.", "Measure with a protractor from the zero line on the correct scale."] },
        { title: "Perimeter and area", points: ["Rectangle: perimeter = 2(length + width); area = length × width.", "Square: perimeter = 4 × side; area = side × side.", "Triangle: area = ½ × base × height (height perpendicular to base).", "Circle: circumference = 2πr; area = πr², with π ≈ 22/7 or 3.14.", "Always write square units (cm², m²) for area."] },
        { title: "Volume and capacity", points: ["Cuboid: volume = length × width × height.", "Cube: volume = side × side × side.", "Cylinder: volume = πr²h.", "1 litre = 1000 cm³; 1 m³ = 1000 litres.", "Capacity problems: divide total volume by container volume, rounding up for containers needed."] },
        { title: "Pythagoras' theorem", points: ["In a right-angled triangle, hypotenuse² = sum of squares of the other two sides.", "The hypotenuse is opposite the right angle and is the longest side.", "Example: sides 3 cm and 4 cm give hypotenuse √(9 + 16) = 5 cm.", "Use it for ladders, diagonals, distances and checking right angles in building.", "Square root at the end — forgetting it is a common mistake."] },
      ],
      examTips: [
        "In an exam, write the formula first, substitute, then calculate with units.",
        "Draw and label a sketch even when one is given.",
        "Area needs square units, volume cubic units — missing units lose marks.",
      ],
      worked: [
        "A rectangular shamba is 8 m by 5 m. Perimeter = 2(8 + 5) = 26 m of fencing.",
        "Area = 8 × 5 = 40 m² for planting.",
        "If seed covers 10 m² per packet, packets needed = 40 ÷ 10 = 4.",
        "Check units: metres for fencing, square metres for area.",
        "Answer: 26 m fencing, 40 m², 4 packets.",
      ],
    }),
  },
  {
    match: /whole number|integer|number line|place value|factor|multiple|prime|operation|rounding|sequence|pattern/,
    subjects: /math/i,
    pack: P({
      definition: "Whole numbers are 0, 1, 2, 3 and so on. Integers include negative numbers, zero and positive numbers, and are shown on a number line.",
      terms: [
        ["place value", "the value of a digit depending on its position"],
        ["factor", "a number that divides another exactly, leaving no remainder"],
        ["multiple", "the result of multiplying a number by a whole number"],
        ["prime number", "a number with exactly two factors: 1 and itself"],
        ["integer", "a positive or negative whole number, or zero"],
        ["estimate", "a sensible approximate answer used to check calculations"],
      ],
      causes: [
        "Our number system is base ten: each place is ten times the place to its right.",
        "Factors and multiples are inverse ideas: 3 is a factor of 12; 12 is a multiple of 3.",
        "On a number line, numbers increase to the right and decrease to the left.",
        "Operations follow order rules: brackets, orders, division/multiplication, addition/subtraction.",
      ],
      effects: [
        "Place value underlies money, measurement and large-number reading.",
        "Factors and multiples help with sharing, grouping, fractions and timetables.",
        "Integers describe temperature, debt, altitude and profit or loss.",
        "Estimation catches unreasonable answers before they cost marks or money.",
      ],
      subtopics: [
        { title: "Place value and rounding", points: ["In 4,582: 4 thousands, 5 hundreds, 8 tens and 2 ones.", "Total value of 5 in 4,582 is 500.", "Round by looking at the next digit: 5 or more rounds up.", "4,582 to the nearest hundred is 4,600.", "Estimate before calculating to know the expected size of the answer."] },
        { title: "Factors, multiples and primes", points: ["Factors of 12: 1, 2, 3, 4, 6, 12. Multiples of 12: 12, 24, 36, …", "Prime numbers: 2, 3, 5, 7, 11, 13… 1 is not prime; 2 is the only even prime.", "HCF is the highest common factor; LCM is the lowest common multiple.", "Use factor trees or listing to find HCF and LCM reliably.", "Divisibility tests: even numbers end in 0,2,4,6,8; multiples of 5 end in 0 or 5."] },
        { title: "Integers on a number line", points: ["Negative numbers lie left of zero; positive numbers lie right of zero.", "−2 is greater than −5 because it is further right.", "Adding a positive moves right; adding a negative moves left.", "Example: −3 + 7 = 4. Example: 5 − 9 = −4.", "Temperature below zero, debts and below-sea-level heights use negatives."] },
        { title: "Order of operations", points: ["Brackets first, then orders (powers and roots).", "Division and multiplication next, left to right.", "Addition and subtraction last, left to right.", "Example: 4 + 3 × 5 = 4 + 15 = 19, not 35.", "Show each step; do not jump straight to the answer."] },
      ],
      examTips: [
        "In an exam, estimate first and compare with your exact answer.",
        "Draw a number line for integer questions — it prevents sign errors.",
        "List factors in pairs so none are missed.",
      ],
      worked: [
        "Work out −3 + 7 − 2 on a number line.",
        "Start at −3, move 7 right to 4.",
        "Move 2 left to 2.",
        "Check by grouping: 7 − 2 = 5, and −3 + 5 = 2.",
        "Answer: 2.",
      ],
    }),
  },
  {
    match: /measurement|length|mass|capacity|time|money|speed|distance|temperature|unit/,
    subjects: /math|science/i,
    pack: P({
      definition: "Measurement compares a quantity with a standard unit, such as metres for length, kilograms for mass, litres for capacity and seconds for time.",
      terms: [
        ["unit", "a standard amount used for measuring, such as a metre or litre"],
        ["estimate", "a sensible guess of a measurement before measuring"],
        ["convert", "change a measurement from one unit to another"],
        ["capacity", "the amount a container can hold"],
        ["speed", "distance travelled in a given time"],
        ["scale", "the relationship between a drawing and real size"],
      ],
      causes: [
        "Standard units let everyone understand a measurement the same way.",
        "Larger units suit larger quantities: kilometres for journeys, grams for spices.",
        "Conversion multiplies or divides by 10, 100 or 1000 in the metric system.",
        "Speed increases when the same distance is covered in less time.",
      ],
      effects: [
        "Accurate measurement matters in building, cooking, medicine and trade.",
        "Wrong units cause wrong answers and real-life losses.",
        "Time management and timetables depend on correct time calculations.",
        "Money calculations need careful addition, subtraction and change.",
      ],
      subtopics: [
        { title: "Length, mass and capacity", points: ["Length: 10 mm = 1 cm, 100 cm = 1 m, 1000 m = 1 km.", "Mass: 1000 g = 1 kg, 1000 kg = 1 tonne.", "Capacity: 1000 ml = 1 litre.", "Choose the unit that fits: ribbon in metres, medicine in millilitres.", "Read scales at eye level to avoid parallax error."] },
        { title: "Time", points: ["60 seconds = 1 minute; 60 minutes = 1 hour; 24 hours = 1 day.", "Use the 24-hour clock for timetables: 2:30 pm is 14:30.", "Duration = finishing time − starting time.", "Convert carefully: 1 hour 20 minutes is 80 minutes, not 120.", "Calendars: leap years have 29 days in February."] },
        { title: "Money", points: ["Count money carefully and record amounts in shillings and cents.", "Change = amount given − cost of items.", "Profit = selling price − buying price; loss is the reverse.", "Discounts and interest are percentages of the original amount.", "Keep records of income and spending to budget wisely."] },
        { title: "Distance, speed and time", points: ["Speed = distance ÷ time.", "Distance = speed × time. Time = distance ÷ speed.", "Keep units consistent: km and hours give km/h.", "Example: 120 km in 2 hours is 60 km/h.", "Average speed uses total distance and total time, including stops."] },
      ],
      examTips: [
        "In an exam, convert to the same unit before calculating.",
        "Write the unit in every answer: m, kg, litres, minutes or KSh.",
        "Check reasonableness: a classroom is not 300 m long.",
      ],
      worked: [
        "A bus travels 180 km in 3 hours. Speed = 180 ÷ 3 = 60 km/h.",
        "At that speed, distance in 2.5 hours = 60 × 2.5 = 150 km.",
        "Time for 90 km = 90 ÷ 60 = 1.5 hours = 1 hour 30 minutes.",
        "Units check: km, hours and km/h match.",
        "Answer: 60 km/h.",
      ],
    }),
  },
  {
    match: /data|graph|chart|table|mean|median|mode|probability|statistic|tally/,
    subjects: /math/i,
    pack: P({
      definition: "Data handling is collecting, organising, presenting and interpreting information using tallies, tables and graphs so that patterns and decisions become clear.",
      terms: [
        ["data", "facts or numbers collected for a purpose"],
        ["tally", "marks grouped in fives for counting"],
        ["mean", "the average: total divided by number of values"],
        ["median", "the middle value when data is arranged in order"],
        ["mode", "the value that appears most often"],
        ["probability", "the chance of an event, from 0 (impossible) to 1 (certain)"],
      ],
      causes: [
        "Raw data is hard to read until it is organised in tables or graphs.",
        "Different graphs suit different data: bar graphs compare, line graphs show change over time.",
        "Averages summarise data but can hide extremes, so range matters too.",
        "Probability is favourable outcomes divided by total possible outcomes.",
      ],
      effects: [
        "Schools use data for attendance, performance and planning.",
        "Businesses use sales data to stock what customers want.",
        "Weather and health data guide public decisions.",
        "Misleading graphs can deceive; always check scales and labels.",
      ],
      subtopics: [
        { title: "Collecting and tallying data", points: ["Decide the question, then collect data by counting, measuring or asking.", "Use tally marks in groups of five for accurate counting.", "Present results in a frequency table with clear headings.", "Check totals match the number of items or people counted.", "Example: favourite fruits in class tallied and totalled."] },
        { title: "Bar graphs and pictographs", points: ["Bar graphs compare quantities with bars of equal width.", "Label both axes, give a title and use an even scale.", "Pictographs use symbols with a key, for example one symbol = 5 learners.", "Read values carefully from the scale, including half units.", "Choose bar graphs for categories, line graphs for change over time."] },
        { title: "Mean, median, mode and range", points: ["Mean = total of values ÷ number of values.", "Median: arrange in order and pick the middle value.", "Mode: the most frequent value; there may be none or more than one.", "Range = highest − lowest value.", "Example: 4, 6, 6, 9, 10 — mean 7, median 6, mode 6, range 6."] },
        { title: "Probability", points: ["Probability = favourable outcomes ÷ total outcomes.", "It lies between 0 and 1, or 0% and 100%.", "A fair coin: P(head) = 1/2. A die: P(6) = 1/6.", "More trials give results closer to the theoretical probability.", "Probability predicts trends, not single outcomes."] },
      ],
      examTips: [
        "In an exam, label axes, title and scale on every graph.",
        "Arrange data in order before finding the median.",
        "Write probability as a fraction, decimal or percentage as asked.",
      ],
      worked: [
        "Marks: 4, 6, 6, 9, 10. Total = 35, number of values = 5.",
        "Mean = 35 ÷ 5 = 7.",
        "Ordered data is already in order; median (middle) = 6.",
        "Mode = 6 (appears twice). Range = 10 − 4 = 6.",
        "Answer: mean 7, median 6, mode 6, range 6.",
      ],
    }),
  },
  {
    match: /map|compass|direction|scale drawing|bearing|grid reference|latitude|longitude|relief|river|landform/,
    subjects: /social|geography/i,
    pack: P({
      definition: "A map is a drawing of an area as seen from above, reduced to scale. Map skills — direction, scale, symbols and grid references — let us locate places and measure distances accurately.",
      terms: [
        ["scale", "the relationship between map distance and ground distance"],
        ["compass direction", "north, south, east, west and points between them"],
        ["symbol", "a sign on a map representing a feature such as a school or river"],
        ["key / legend", "the list explaining symbols used on a map"],
        ["grid reference", "numbers locating a place using eastings and northings"],
        ["relief", "the height and shape of the land surface"],
      ],
      causes: [
        "The Earth is too large to draw at full size, so maps shrink distances using scale.",
        "Compass directions give a common language for location and movement.",
        "Symbols replace real features so maps stay clear and readable.",
        "Rivers erode valleys, transport sediment and deposit it, shaping relief over time.",
      ],
      effects: [
        "Maps guide travel, farming, building, conservation and emergency response.",
        "Scale allows real distances and areas to be calculated from a page.",
        "Understanding relief explains settlement, farming and transport routes.",
        "Grid references let rescuers and surveyors pinpoint exact locations.",
      ],
      subtopics: [
        { title: "Direction and compass points", points: ["Main points: North, East, South, West — remember Never Eat Soggy Wheat.", "Intermediate points: North-East, South-East, South-West, North-West.", "Use the north arrow on the map; do not assume the top is always north.", "State direction from one place to another, for example the school is north-east of the market.", "A compass needle points north because of the Earth's magnetism."] },
        { title: "Scale and distance", points: ["Scale 1:50 000 means 1 cm on the map represents 50 000 cm (500 m) on the ground.", "Measure map distance with a ruler or string for curved roads and rivers.", "Ground distance = map distance × scale denominator, then convert units.", "Large-scale maps show small areas in detail; small-scale maps show large areas briefly.", "Always state the unit in your answer: metres or kilometres."] },
        { title: "Symbols, key and grid references", points: ["Common symbols: blue lines for rivers, black squares for buildings, green for vegetation.", "Always read the key before interpreting a map.", "Grid references: read eastings first (along the corridor), then northings (up the stairs).", "Four-figure references locate a square; six-figure references pinpoint a place.", "Example: 4726 means easting 47, northing 26."] },
        { title: "Relief and rivers", points: ["Contour lines join places of equal height; close contours mean steep slopes.", "Rivers flow from high to low ground, eroding in upper courses and depositing in lower courses.", "Features include valleys, waterfalls, meanders, flood plains and deltas.", "People settle near water but must avoid flood-prone land.", "Dams store water for irrigation, electricity and domestic use."] },
      ],
      examTips: [
        "In an exam, quote evidence from the map: symbols, scale and grid references.",
        "Show scale calculations step by step with unit conversion.",
        "Direction answers must name both places: 'X is north of Y'.",
      ],
      worked: [
        "Map scale 1:50 000. Distance between school and market on map = 4 cm.",
        "Ground distance = 4 × 50 000 cm = 200 000 cm.",
        "Convert: 200 000 cm = 2 000 m = 2 km.",
        "Check: 1 cm represents 0.5 km, so 4 cm represents 2 km.",
        "Answer: 2 km.",
      ],
    }),
  },
  {
    match: /grammar|noun|verb|adjective|adverb|pronoun|sentence|punctuation|comprehension|composition|writing|reading|listening|speaking|poem|poetry|story|oral/,
    subjects: /english|kiswahili|lugha|literature|language/i,
    pack: P({
      definition: "Language skills — listening, speaking, reading and writing — grow together. Grammar is the system of rules that helps us build clear, correct sentences.",
      terms: [
        ["noun", "a word naming a person, place, thing or idea"],
        ["verb", "a word showing action or state of being"],
        ["adjective", "a word describing a noun"],
        ["adverb", "a word describing a verb, adjective or another adverb"],
        ["pronoun", "a word used instead of a noun, such as he, she, they"],
        ["paragraph", "a group of sentences about one main idea"],
      ],
      causes: [
        "Word classes work together: nouns name, verbs act, adjectives and adverbs add detail.",
        "Subject–verb agreement makes sentences correct: she walks, they walk.",
        "Punctuation guides the reader: full stops end, commas pause, question marks ask.",
        "Reading widely builds vocabulary, spelling and sentence patterns for writing.",
      ],
      effects: [
        "Clear language earns marks in every subject, not only English or Kiswahili.",
        "Good listening and speaking build confidence in class and community.",
        "Comprehension skills unlock textbooks, examinations and instructions.",
        "Creative writing develops imagination, organisation and expression.",
      ],
      subtopics: [
        { title: "Parts of speech", points: ["Nouns: teacher, Nairobi, book, kindness. Proper nouns begin with capital letters.", "Verbs show action or state: run, write, is, are, was.", "Adjectives describe nouns: a tall tree, three mangoes, this book.", "Adverbs describe how, when or where: quickly, yesterday, outside.", "Pronouns replace nouns: Amina → she; the boys → they."] },
        { title: "Sentence construction", points: ["A sentence needs a subject and a verb and must make complete sense.", "Statements end with full stops; questions with question marks; exclamations with exclamation marks.", "Join ideas with conjunctions: and, but, because, although, so.", "Vary sentence beginnings to make writing interesting.", "Read sentences aloud to hear errors your eyes may miss."] },
        { title: "Comprehension", points: ["Read the questions first so you know what to look for.", "Skim the passage for the main idea, then read carefully for details.", "Answer in your own words unless the question asks for a quotation.", "Use context clues to work out meanings of new words.", "Support answers with evidence from the passage."] },
        { title: "Composition and creative writing", points: ["Plan before writing: beginning, middle and end, with key points for each paragraph.", "Use the five senses to describe scenes vividly.", "Show feelings through actions and dialogue instead of only naming them.", "Edit for spelling, punctuation, paragraphing and tense consistency.", "Give your work a suitable title and present it neatly."] },
      ],
      examTips: [
        "In an exam, answer comprehension in complete sentences where required.",
        "Underline key words in questions: who, where, why, how, explain.",
        "Leave time to edit compositions — presentation and accuracy earn marks.",
      ],
      worked: [
        "Improve: 'The boy ran.' Add adjective and adverb: 'The small boy ran quickly.'",
        "Add reason with a conjunction: 'The small boy ran quickly because he was late.'",
        "Check agreement: boy (singular) → was, not were.",
        "Punctuate and read aloud to confirm it sounds right.",
        "Final sentence is clear, complete and interesting.",
      ],
    }),
  },
  {
    match: /sarufi|nomino|kitenzi|kivumishi|kiwakilishi|sentensi|ufahamu|insha|kusoma|kuandika|kusikiliza|kuzungumza|shairi|hadithi/,
    pack: P({
      definition: "Sarufi ni kanuni zinazoongoza matumizi sahihi ya lugha. Ujuzi wa kusikiliza, kuzungumza, kusoma na kuandika hukua pamoja.",
      terms: [
        ["nomino", "neno linalotaja mtu, mahali, kitu au dhana"],
        ["kitenzi", "neno linaloonyesha kitendo au hali"],
        ["kivumishi", "neno linaloeleza sifa ya nomino"],
        ["kiwakilishi", "neno linalotumika badala ya nomino"],
        ["sentensi", "kundi la maneno lenye maana kamili"],
        ["aya", "kundi la sentensi zinazoeleza wazo moja kuu"],
      ],
      causes: [
        "Aina za maneno hufanya kazi pamoja kujenga sentensi sahihi.",
        "Upatanisho wa kisarufi huunganisha kiima na kiarifu kwa usahihi.",
        "Alama za uakifishaji humwongoza msomaji: nukta, mkato na alama ya kuuliza.",
        "Kusoma kwa wingi huongeza msamiati na ujuzi wa kuandika.",
      ],
      effects: [
        "Lugha fasaha husaidia katika masomo yote na mawasiliano ya kila siku.",
        "Ufahamu mzuri hurahisisha kujibu maswali ya mitihani.",
        "Uandishi wa ubunifu hukuza fikra na mpangilio wa mawazo.",
        "Kusikiliza kwa makini hujenga heshima na uelewa darasani.",
      ],
      subtopics: [
        { title: "Aina za maneno", points: ["Nomino: mwalimu, Nairobi, kitabu, upendo.", "Vitenzi huonyesha kitendo: anakimbia, anaandika, ni.", "Vivumishi hueleza nomino: mti mrefu, maembe matatu.", "Viwakilishi hutumika badala ya nomino: yeye, wao, sisi.", "Vielezi hueleza jinsi, wakati au mahali: haraka, jana, nje."] },
        { title: "Ujenzi wa sentensi", points: ["Sentensi kamili ina kiima na kiarifu na maana inayoeleweka.", "Tumia viunganishi kuunganisha mawazo: na, lakini, kwa sababu, ingawa.", "Anza sentensi kwa njia tofauti ili uandishi uvutie.", "Soma sentensi kwa sauti ili kusikia makosa.", "Hakiki tahajia na uakifishaji kabla ya kuwasilisha kazi."] },
        { title: "Ufahamu", points: ["Soma maswali kwanza ili ujue unachotafuta.", "Soma kifungu kwa haraka kupata wazo kuu, kisha kwa makini.", "Jibu kwa maneno yako mwenyewe isipokuwa ukiombwa kunukuu.", "Tumia muktadha kuelewa maana ya maneno mapya.", "Toa ushahidi kutoka kifunguni kuunga mkono jibu lako."] },
        { title: "Insha", points: ["Panga kabla ya kuandika: utangulizi, kiini na hitimisho.", "Tumia hisia tano kueleza mandhari kwa uhai.", "Onyesha hisia kupitia vitendo na mazungumzo.", "Hariri tahajia, uakifishaji na aya.", "Weka kichwa kinachofaa na uandike kwa hati nadhifu."] },
      ],
      examTips: [
        "Katika mtihani, jibu maswali ya ufahamu kwa sentensi kamili inapohitajika.",
        "Pigia mstari maneno muhimu: nani, wapi, kwa nini, eleza.",
        "Tenga muda wa kuhariri insha yako mwishoni.",
      ],
    }),
  },
  {
    match: /creation|bible|jesus|god|church|prayer|faith|moral|values|prophet|quran|islam|allah|worship|religious/,
    subjects: /religious|cre|ire|hre/i,
    pack: P({
      definition: "Religious Education helps learners understand sacred teachings, develop values such as love, respect, honesty and responsibility, and apply them in daily life.",
      terms: [
        ["faith", "trust and belief in God and His teachings"],
        ["prayer", "communicating with God through praise, thanks, confession and requests"],
        ["value", "a good quality that guides behaviour, such as honesty"],
        ["worship", "honouring God through prayer, song, giving and service"],
        ["conscience", "the inner sense of right and wrong"],
        ["stewardship", "caring responsibly for God's creation and gifts"],
      ],
      causes: [
        "Sacred texts teach how God relates to people and how people should treat one another.",
        "Values are learned at home, in places of worship, at school and in the community.",
        "Choices have consequences for ourselves, others and the environment.",
        "Respect for other faiths builds peace and unity in a diverse country.",
      ],
      effects: [
        "Living by good values builds trust, friendship and strong communities.",
        "Caring for creation protects water, trees, animals and future generations.",
        "Forgiveness and reconciliation heal broken relationships.",
        "Honesty and responsibility prepare learners for leadership and service.",
      ],
      subtopics: [
        { title: "Teachings and their meaning", points: ["Read the passage carefully and identify the main teaching.", "Note who is involved, what happens, and what God or the prophet teaches.", "Explain difficult words using the context or a dictionary.", "Summarise the teaching in your own words.", "Connect the teaching to a value, such as love, obedience or compassion."] },
        { title: "Values in daily life", points: ["Love: care for family, friends, neighbours and those in need.", "Honesty: tell the truth and return what does not belong to you.", "Respect: listen to others, including those of different faiths and cultures.", "Responsibility: do duties at home and school without being forced.", "Forgiveness: apologise sincerely and pardon those who wrong you."] },
        { title: "Worship, prayer and service", points: ["Prayer includes praise, thanksgiving, confession and intercession for others.", "Worship also happens through singing, giving, reading scripture and serving.", "Serving others — visiting the sick, helping the elderly — expresses faith in action.", "Keep places of worship clean and behave reverently.", "Set aside regular time for prayer and reflection."] },
        { title: "Caring for creation and community", points: ["Human beings are stewards: use resources wisely and avoid waste.", "Plant trees, protect water sources and keep surroundings clean.", "Share with the needy and stand against injustice peacefully.", "Resolve conflicts through dialogue, mediation and forgiveness.", "Be a peacemaker at home, at school and in the community."] },
      ],
      examTips: [
        "In an exam, state the teaching, give evidence from the text, then apply it to life.",
        "Name the value clearly in every application answer.",
        "Show respect for all faiths in your wording.",
      ],
    }),
  },
  {
    match: /creative art|visual art|music|dance|drama|theatre|drawing|painting|colour|design.*art|craft/,
    subjects: /creative|art|music/i,
    pack: P({
      definition: "Creative Arts develop imagination and skill through visual arts, music, dance and drama. Learners create, perform, present and appreciate artistic work.",
      terms: [
        ["composition", "the arrangement of elements in an artwork or performance"],
        ["rhythm", "the pattern of beats in music or movement"],
        ["texture", "how a surface feels or looks as if it feels"],
        ["melody", "a sequence of musical notes forming a tune"],
        ["choreography", "the planned arrangement of dance movements"],
        ["appreciation", "judging and valuing artwork with reasons"],
      ],
      causes: [
        "Elements such as line, colour, shape, texture, rhythm and space build every artwork.",
        "Practice and feedback refine technique step by step.",
        "Culture, environment and personal experience inspire creative ideas.",
        "Safe use of tools and materials protects learners and artwork.",
      ],
      effects: [
        "Arts build confidence, communication, teamwork and cultural identity.",
        "Creative skills support careers in design, media, music and performance.",
        "Art communicates messages about health, environment and community life.",
        "Appreciating others' work develops respect and critical thinking.",
      ],
      subtopics: [
        { title: "Elements of visual art", points: ["Line can be straight, curved, thick, thin, broken or continuous.", "Colour: primary colours are red, blue and yellow; mixing gives secondary colours.", "Shape and form describe flat outlines and solid objects.", "Texture may be rough, smooth, soft or hard, real or drawn.", "Space and balance arrange elements so the work feels complete."] },
        { title: "Music: rhythm, melody and performance", points: ["Beat is the steady pulse; rhythm is the pattern of long and short sounds.", "Melody rises and falls; dynamics describe loud and soft.", "Sing or play in tune, in time and with expression.", "Warm up voices and handle instruments with care.", "Listen to others to keep together as an ensemble."] },
        { title: "Dance and drama", points: ["Dance uses body, space, time, energy and relationships.", "Warm up before dancing and cool down afterwards to prevent injury.", "Drama uses voice, facial expression, gesture and movement to tell stories.", "Rehearse lines and movements; respect fellow performers.", "Costumes, props and stage space support the message."] },
        { title: "Creating, presenting and appreciating", points: ["Plan ideas through sketches, drafts or rehearsals.", "Make creative choices and be ready to explain them.", "Present confidently to an audience and accept feedback graciously.", "Appreciate work by describing, analysing, interpreting and judging with reasons.", "Clean up and store materials and instruments properly."] },
      ],
      examTips: [
        "In an exam, name the element or technique, then explain its effect in the work.",
        "Use subject vocabulary: composition, rhythm, texture, melody, dynamics.",
        "Safety and care of materials/instruments earn marks in practical answers.",
      ],
    }),
  },
  {
    match: /sport|physical education|fitness|athletics|games|ball|warm.?up|exercise|health.*fitness/,
    subjects: /sport|physical|creative/i,
    pack: P({
      definition: "Physical Education develops fitness, movement skills, teamwork and healthy habits through games, athletics, dance, gymnastics and other physical activities.",
      terms: [
        ["fitness", "the ability to carry out daily activities with energy and without undue tiredness"],
        ["warm-up", "gentle activity preparing the body for exercise"],
        ["cool-down", "gentle activity and stretching after exercise"],
        ["endurance", "the ability to keep going for a long time"],
        ["flexibility", "the range of movement at joints"],
        ["fair play", "playing by rules with respect for opponents and officials"],
      ],
      causes: [
        "Regular activity strengthens heart, lungs, muscles and bones.",
        "Warming up raises body temperature and reduces injury risk.",
        "Skills improve through correct technique and repeated practice.",
        "Teamwork, communication and tactics decide many games.",
      ],
      effects: [
        "Fit learners concentrate better, sleep well and resist lifestyle diseases.",
        "Sports build confidence, discipline, leadership and friendship.",
        "Poor technique, no warm-up and unsafe surfaces cause injuries.",
        "Fair play and respect build character on and off the field.",
      ],
      subtopics: [
        { title: "Warm-up and cool-down", points: ["Start with light jogging or skipping to raise body temperature.", "Mobilise joints: neck, shoulders, hips, knees and ankles.", "Stretch major muscles gently without bouncing.", "After activity, walk slowly and stretch to cool down.", "Drink water before, during and after exercise."] },
        { title: "Fitness components", points: ["Cardiovascular endurance: running, cycling, swimming.", "Muscular strength and endurance: push-ups, sit-ups, carrying loads safely.", "Flexibility: stretching exercises for joints and muscles.", "Speed, agility, balance and coordination through drills and games.", "Train gradually; rest and sleep allow the body to recover."] },
        { title: "Games skills and tactics", points: ["Master basic skills: passing, catching, dribbling, shooting, serving.", "Keep eyes on the ball and move into space to receive passes.", "Communicate with teammates and follow the agreed tactics.", "Know and obey rules; respect referees' decisions.", "Practise weaker skills patiently instead of avoiding them."] },
        { title: "Safety and fair play", points: ["Check the playing surface and equipment before starting.", "Wear suitable clothing and footwear; remove jewellery.", "Stop and report pain, dizziness or injury immediately.", "Respect opponents, officials and spectators at all times.", "Win with humility and lose with dignity."] },
      ],
      examTips: [
        "In an exam, link each activity to the fitness component it develops.",
        "Warm-up, cool-down, hydration and safety are key marking points.",
        "Explain tactics and teamwork, not only individual skills.",
      ],
    }),
  },
  {
    match: /business|entrepreneur|trade|market|money management|saving|banking|budget|profit|consumer/,
    subjects: /business|social|home science/i,
    pack: P({
      definition: "Business studies examine how goods and services are produced, marketed and sold to satisfy human needs and wants, and how money is managed wisely.",
      terms: [
        ["entrepreneur", "a person who starts and runs a business, taking risks for profit"],
        ["capital", "money or assets used to start and run a business"],
        ["profit", "money remaining after costs are subtracted from sales"],
        ["budget", "a plan for income and spending over a period"],
        ["consumer", "a person who buys and uses goods and services"],
        ["marketing", "activities that inform customers and promote sales"],
      ],
      causes: [
        "Needs are essentials for survival; wants are desires that improve comfort.",
        "Businesses succeed by meeting customer needs at fair prices with good quality.",
        "Saving and budgeting prevent debt and prepare for emergencies and goals.",
        "Records show whether a business is making profit or loss.",
      ],
      effects: [
        "Businesses create jobs, income and goods and services for communities.",
        "Wise consumers compare price, quality and safety before buying.",
        "Poor records, overspending and dishonesty destroy businesses.",
        "Ethical business builds trust and long-term customers.",
      ],
      subtopics: [
        { title: "Needs, wants and entrepreneurship", points: ["Needs: food, shelter, clothing, education and health care.", "Wants: luxuries such as expensive phones and entertainment.", "Entrepreneurs identify opportunities, organise resources and take calculated risks.", "Qualities: creativity, persistence, honesty, planning and customer care.", "Small businesses include kiosks, salons, tailoring, farming and repair services."] },
        { title: "Money management and saving", points: ["Budget: list income, plan spending, save before spending on wants.", "Save regularly in a bank, SACCO, mobile money account or savings group.", "Borrow only for productive purposes and understand interest and repayment.", "Keep money safe; avoid sharing PINs and passwords.", "Set goals: school fees, tools, stock or emergencies."] },
        { title: "Trade and marketing", points: ["Retailers sell in small quantities to consumers; wholesalers sell in bulk to retailers.", "Marketing uses display, pricing, advertising and good customer service.", "Packaging protects goods and attracts buyers; labels give information.", "Fair prices, honest weights and quality goods keep customers returning.", "Digital marketing through phones reaches many customers cheaply."] },
        { title: "Records and consumer protection", points: ["Keep receipts, invoices, cash books and stock records.", "Profit = total sales − total costs; calculate regularly.", "Consumers have rights to safety, information, choice and redress.", "Check expiry dates, weights and prices before paying.", "Report fake goods and unfair practices to authorities."] },
      ],
      examTips: [
        "In an exam, distinguish needs from wants with examples.",
        "Show profit and budget calculations step by step.",
        "Link business success to customer satisfaction and honest records.",
      ],
      worked: [
        "A trader buys 50 mangoes at KSh 20 each: cost = 50 × 20 = KSh 1,000.",
        "Transport costs KSh 100, so total cost = KSh 1,100.",
        "She sells all at KSh 30 each: sales = 50 × 30 = KSh 1,500.",
        "Profit = 1,500 − 1,100 = KSh 400.",
        "Answer: profit of KSh 400.",
      ],
    }),
  },
  {
    match: /computer|ict|digital|internet|software|hardware|keyboard|online safety|technology.*information/,
    subjects: /computer|ict|pre-technical/i,
    pack: P({
      definition: "Information and Communication Technology (ICT) uses computers and digital devices to create, store, process and share information safely and responsibly.",
      terms: [
        ["hardware", "the physical parts of a computer, such as monitor and keyboard"],
        ["software", "programs and applications that tell hardware what to do"],
        ["input device", "hardware used to enter data, such as keyboard and mouse"],
        ["output device", "hardware that presents results, such as monitor and printer"],
        ["file", "a named collection of stored data, such as a document or photo"],
        ["password", "a secret word or code protecting an account"],
      ],
      causes: [
        "Computers process data quickly and accurately when given correct instructions.",
        "Input, processing, storage and output work together in every task.",
        "The internet connects devices worldwide for communication and information.",
        "Weak passwords and careless sharing expose users to fraud and cyberbullying.",
      ],
      effects: [
        "ICT supports learning, business, health, farming information and government services.",
        "Digital skills create employment and entrepreneurship opportunities.",
        "Too much screen time harms eyes, posture, sleep and physical activity.",
        "Online safety habits protect identity, money and reputation.",
      ],
      subtopics: [
        { title: "Parts of a computer", points: ["Monitor displays information; keyboard and mouse enter data and commands.", "The system unit contains the processor, memory and storage.", "Printers and speakers are output devices; scanners and microphones are input devices.", "Storage devices include hard disks, SSDs, flash disks and memory cards.", "Handle devices gently, keep liquids away and shut down properly."] },
        { title: "Software and files", points: ["Operating systems manage the computer and run applications.", "Word processors create documents; spreadsheets calculate; browsers access the web.", "Save work regularly with clear file names in organised folders.", "Back up important files in a second place.", "Install software only from trusted sources to avoid viruses."] },
        { title: "Internet and communication", points: ["Search engines find information; check several sources for reliability.", "Email, messaging and video calls connect people across distances.", "Download and upload speeds affect how fast files move.", "Respect copyright: do not copy others' work and claim it as yours.", "Think before posting: online content can be copied and kept forever."] },
        { title: "Online safety and health", points: ["Use strong, unique passwords and never share PINs or codes.", "Do not meet online strangers or share personal details and photos.", "Report cyberbullying and block abusive accounts.", "Sit with good posture, rest eyes regularly and take movement breaks.", "Balance screen time with reading, play, family time and sleep."] },
      ],
      examTips: [
        "In an exam, classify devices as input, output, storage or processing with examples.",
        "Online safety points: passwords, privacy, reporting and screen-time balance.",
        "Explain ICT benefits and risks in balanced answers.",
      ],
    }),
  },
  {
    match: /pre-technical|tools|workshop|materials|drawing.*technical|building|construction|woodwork|metalwork|electricity.*installation|plumbing/,
    subjects: /pre-technical|technical/i,
    pack: P({
      definition: "Pre-Technical Studies develop practical skills in materials, tools, drawing, construction and simple production, with safety and quality at the centre of every task.",
      terms: [
        ["tool", "an instrument used to carry out a practical task"],
        ["material", "a substance used to make products, such as timber or metal"],
        ["measurement", "finding size, length or quantity using standard units"],
        ["technical drawing", "an accurate drawing showing sizes and construction details"],
        ["finishing", "final treatment that improves appearance and durability"],
        ["safety gear", "protective clothing and equipment worn during work"],
      ],
      causes: [
        "Correct tools and materials produce accurate, durable work.",
        "Measuring twice and cutting once prevents waste and errors.",
        "Dull, damaged or wrongly used tools cause accidents and poor quality.",
        "Planning, drawing and costing come before production begins.",
      ],
      effects: [
        "Practical skills support employment, self-reliance and home repairs.",
        "Safe workshops prevent injuries and damage to tools and materials.",
        "Quality finishing increases product value and lifespan.",
        "Recycling materials saves money and protects the environment.",
      ],
      subtopics: [
        { title: "Tools and their uses", points: ["Measuring tools: tape measure, ruler, try square and spirit level.", "Cutting tools: saw, chisel, plane, snips and files.", "Holding tools: vice, clamp and pliers.", "Use each tool for its intended purpose only.", "Clean, oil where needed and store tools safely after use."] },
        { title: "Materials", points: ["Timber is renewable, easy to work and used for furniture and construction.", "Metals are strong and durable but can rust without protection.", "Plastics are light and waterproof but harm the environment if discarded carelessly.", "Choose materials by strength, cost, availability and purpose.", "Season and store timber dry to prevent warping and insect attack."] },
        { title: "Drawing, measuring and marking out", points: ["Sketch ideas first, then draw to scale with dimensions.", "Mark out accurately using pencil, square and marking gauge.", "Check measurements before cutting any material.", "Label parts and keep a cutting list to reduce waste.", "Neat drawings communicate ideas to others clearly."] },
        { title: "Workshop safety", points: ["Wear safety gear: eye protection, gloves, apron and closed shoes.", "Keep the floor clear and tools organised; report damaged tools.", "Clamp work securely; keep hands away from cutting edges.", "Switch off machines and wait for moving parts to stop.", "Know where the first aid kit and fire extinguisher are kept."] },
      ],
      examTips: [
        "In an exam, match each tool to its use and material.",
        "Safety rules earn marks in every practical answer.",
        "Show measurements with units and check them before cutting.",
      ],
    }),
  },
  {
    match: /home science|clothing|textile|sewing|laundry|home management|family|child care|first aid/,
    subjects: /home science|agriculture/i,
    pack: P({
      definition: "Home Science applies knowledge of food, clothing, housing, family care and home management to improve health, comfort and wellbeing at home.",
      terms: [
        ["textile", "woven or knitted fabric used for clothing and household items"],
        ["laundry", "washing, drying and ironing clothes and household linen"],
        ["budget", "a plan for household income and spending"],
        ["first aid", "immediate help given to an injured or suddenly ill person"],
        ["hygiene", "practices that keep body, food and home clean and healthy"],
        ["consumer", "a person who buys and uses goods and services"],
      ],
      causes: [
        "Clean homes, safe food and cared-for clothing prevent disease and discomfort.",
        "Planning meals, budgets and chores saves time, money and energy.",
        "Correct laundry methods protect fabrics and remove germs and stains.",
        "Prompt first aid prevents injuries from becoming worse.",
      ],
      effects: [
        "Healthy families learn, work and relate better together.",
        "Wise home management reduces waste and financial stress.",
        "Sewing and repair skills extend clothing life and save money.",
        "Safe homes prevent burns, falls, poisoning and electrical accidents.",
      ],
      subtopics: [
        { title: "Food and kitchen hygiene", points: ["Wash hands before cooking and eating; keep nails short and clean.", "Store food covered, cook thoroughly and reheat leftovers properly.", "Keep raw and cooked foods separate; wash utensils with soap.", "Clean the kitchen daily and dispose of waste properly.", "Plan balanced meals using locally available foods."] },
        { title: "Clothing and laundry", points: ["Sort laundry by colour and fabric before washing.", "Use correct water temperature and detergent amount; rinse well.", "Dry clothes in sunlight where possible to kill germs.", "Iron at the right temperature for the fabric; store clothes clean and dry.", "Repair tears and replace buttons promptly to extend garment life."] },
        { title: "Home management and budgeting", points: ["List household needs and prioritise essentials in the budget.", "Share chores fairly among family members.", "Save regularly for emergencies, school needs and goals.", "Compare prices and quality before buying; avoid impulse purchases.", "Maintain the home: fix leaks, clear drainage and keep surroundings clean."] },
        { title: "Safety and first aid", points: ["Keep medicines, chemicals and sharp objects away from children.", "Treat burns with cool running water; cover with a clean cloth.", "For bleeding, press with a clean cloth and raise the injured part.", "Do not move a seriously injured person unnecessarily; call for help.", "Keep a stocked first aid kit and emergency numbers accessible."] },
      ],
      examTips: [
        "In an exam, link every practice to health, safety or saving resources.",
        "Laundry order: sort, wash, rinse, dry, iron, store.",
        "First aid answers: protect yourself, assess, treat, seek help.",
      ],
    }),
  },
  {
    match: /history|community|county|citizenship|government|constitution|rights|responsibilities|culture|heritage|migration|trade.*history/,
    subjects: /social|history|citizenship/i,
    pack: P({
      definition: "Social Studies help learners understand their community, county, country and the wider world — its people, history, government, culture and environment — and their rights and responsibilities as citizens.",
      terms: [
        ["community", "people living together in an area, sharing services and culture"],
        ["constitution", "the supreme law guiding how a country is governed"],
        ["citizen", "a legal member of a country with rights and responsibilities"],
        ["culture", "the way of life of a people: language, food, dress, beliefs and customs"],
        ["heritage", "valuable things passed from past generations"],
        ["democracy", "government chosen by the people through free elections"],
      ],
      causes: [
        "Communities form around water, fertile land, trade, security and shared culture.",
        "Migration is caused by jobs, education, marriage, conflict or environmental change.",
        "Governments provide services such as education, health, roads and security.",
        "Rights come with responsibilities: respecting others, obeying laws and caring for the environment.",
      ],
      effects: [
        "Active citizens build peaceful, developed communities.",
        "Preserving culture and heritage strengthens identity and tourism.",
        "Corruption and conflict slow development and harm the vulnerable.",
        "Devolution brings services and decision-making closer to citizens in counties.",
      ],
      subtopics: [
        { title: "Community and culture", points: ["Communities share language, customs, celebrations and support systems.", "Cultural practices include food, dress, music, dance, stories and ceremonies.", "Respect diversity: Kenya has many communities with rich cultures.", "Harmful practices that injure or discriminate should be abandoned.", "Elders, leaders and institutions guide and unite communities."] },
        { title: "Rights and responsibilities", points: ["Rights include life, education, health, expression and protection.", "Responsibilities include obeying laws, respecting others and paying taxes.", "Children have rights to care, education, play and protection from abuse.", "Freedom ends where another person's rights begin.", "Report abuse and injustice to trusted adults and authorities."] },
        { title: "Government and citizenship", points: ["Kenya's government has national and county levels under the Constitution.", "Citizens elect leaders through free and fair elections.", "Arms of government: legislature makes laws, executive implements, judiciary interprets.", "Public participation lets citizens give views on decisions affecting them.", "Paying taxes funds schools, hospitals, roads and security."] },
        { title: "History and heritage", points: ["History explains how communities, trade and nations developed.", "Sources include oral traditions, artefacts, documents and sites.", "Heritage sites and museums preserve memory and attract tourism.", "Heroes and heroines contributed to freedom, education and development.", "Learning history prevents repeating past mistakes."] },
      ],
      examTips: [
        "In an exam, give evidence and examples from your community, county or country.",
        "Balance rights with responsibilities in citizenship answers.",
        "Use correct terms: constitution, devolution, democracy, heritage.",
      ],
    }),
  },
];

export function notesPackFor(subject: string, topic: string): NotesPack | null {
  const t = topic.toLowerCase();
  for (const rule of RULES) {
    if (rule.subjects && !rule.subjects.test(subject)) continue;
    if (rule.match.test(t)) return rule.pack;
  }
  return null;
}
