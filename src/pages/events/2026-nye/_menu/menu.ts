import type { Content } from "./diets";

/** A planned time, for which the page offers a timer. */
export interface Start {
  /** The course that it moves along with, when that is delayed. */
  course: string;
  /** The time in Amsterdam, for example "18:45". */
  time: string;
  /** Without the time, because a delay changes that. */
  label: string;
  /** The id of the recipe, when the timer has to stay secret with it. */
  dish?: string;
}

/** Something to do. The page writes "om" and the time of `start` after the text. */
export interface Task {
  text: string;
  start?: Start;
  /** The same label as in the recipe of the dish, so that both are one timer. */
  timer?: { dish: string; label: string; minutes: number };
  /** For work long before the course: it began yesterday, or can be done today. */
  ahead?: "yesterday" | "today";
}

export interface Dish {
  id: string;
  name: string;
  /** What is in the normal version. The names of the guests stay in the database. */
  contains: Content[];
  text?: string;
  hasRecipe?: boolean;
  /** The id of the dish that some guests get this one instead of. */
  replaces?: string;
  /** What the recipe does not say, because it is only for this evening. */
  tonight?: Task[];
  /** For a dish without a recipe. */
  ingredients?: string[];
}

export interface Course {
  /** Guests can read this in the page of a secret course, so it names no dish. */
  id: string;
  name: string;
  /** When the cooks start. */
  prepare?: Start;
  /** The time in Amsterdam at which it is on the table. */
  serve: string;
  dishes: Dish[];
  /** Dishes of a later course that need work during this one. */
  startEarly?: { dish: string; what: string }[];
  /** What to do in which order, when several dishes share the kitchen. */
  plan?: Task[];
}

// The recipe and the menu show the same timer.
const RISOTTO_START = {
  course: "tussen-1",
  time: "18:45",
  label: "Begin met het eerste warme tussengerecht",
};
const GNOCCHI_START = {
  course: "tussen-1",
  time: "19:15",
  label: "Gnocchi koken",
  dish: "gnocchi",
};

export const COURSES: Course[] = [
  {
    id: "aperitief",
    name: "Aperitief",
    serve: "17:00",
    dishes: [
      { id: "hummus", name: "Hummus", contains: ["garlic", "beans"] },
      { id: "vleesjes", name: "Vleesjes", contains: ["meat", "garlic"] },
      { id: "burrata", name: "Burrata", contains: ["lactose", "animal"] },
      {
        id: "pesto",
        name: "Pesto",
        contains: ["garlic", "animal"],
      },
      { id: "olijven", name: "Olijven", contains: [] },
      { id: "padronpepers", name: "Padrónpepers", contains: [] },
      { id: "snackwortels", name: "Snackwortels", contains: [] },
      {
        id: "stokbrood",
        name: "Stokbrood",
        contains: ["gluten"],
      },
      { id: "crackers", name: "Crackers", contains: ["gluten"] },
      {
        id: "glutenvrije-crackers",
        name: "Glutenvrije crackers",
        contains: [],
      },
      {
        id: "geitenkaashapjes",
        name: "Geitenkaashapjes",
        text: "met crispy chili-honing",
        contains: ["gluten", "lactose", "animal", "garlic"],
        hasRecipe: true,
      },
      {
        id: "opgeklopte-roomboter",
        name: "Opgeklopte roomboter",
        text: "met gepofte knoflook, chili en honing",
        contains: ["lactose", "animal", "garlic", "gluten"],
        hasRecipe: true,
      },
      {
        id: "tonijnsalade",
        name: "Tonijnsalade",
        text: "met sjalot en crispy chili",
        contains: ["fish", "animal", "onion", "garlic", "gluten"],
        ingredients: [
          "3 blikjes tonijn op water",
          "3 sjalotten",
          "ketchup",
          "mosterd",
          "lactosevrije mayonaise",
          "crispy chili-olie",
        ],
      },
    ],
  },
  {
    id: "koud",
    name: "Koud voorgerecht",
    prepare: {
      course: "koud",
      time: "18:00",
      label: "Begin met het koude voorgerecht",
    },
    serve: "18:30",
    dishes: [
      {
        id: "worteltartaar",
        name: "Worteltartaar",
        text: "met augurk, kappertjes en wasabimayonaise",
        contains: ["onion"],
        hasRecipe: true,
        tonight: [
          {
            text: "De wortels zijn al gegaard. Ga verder bij stap 6, en laat ze op tijd ontdooien.",
            ahead: "yesterday",
          },
          {
            text: "Maak bij stap 12 twee grote rondjes voor wie geen tonijntartaar eet, en van de rest kleine rondjes.",
          },
        ],
      },
      {
        id: "tonijntartaar",
        name: "Tonijntartaar",
        text: "met avocado, limoen en sesam",
        contains: ["fish", "garlic", "onion", "ginger"],
        hasRecipe: true,
      },
    ],
  },
  {
    id: "tussen-1",
    name: "Warm tussengerecht",
    prepare: RISOTTO_START,
    serve: "19:30",
    dishes: [
      {
        id: "paddenstoelenrisotto",
        name: "Risotto met paddenstoelen",
        text: "met truffelolie, pancetta en pittige kiemgroenten",
        contains: ["onion", "garlic", "meat"],
        hasRecipe: true,
        tonight: [
          { text: "Doe stap 1 tot en met 5 vooraf.", ahead: "today" },
          {
            text: "Begin met stap 6",
            start: RISOTTO_START,
          },
        ],
      },
      {
        id: "gnocchi",
        name: "Gnocchi met paddenstoelen",
        text: "met zongedroogde tomaat en pancetta",
        contains: ["meat", "lactose", "animal"],
        hasRecipe: true,
        replaces: "paddenstoelenrisotto",
        tonight: [
          {
            text: "Doe stap 1 tot en met 5 vooraf, samen met de risotto.",
            ahead: "today",
          },
          {
            text: "Begin met stap 6",
            start: GNOCCHI_START,
          },
        ],
      },
    ],
    // The mash also goes under the scallops, so it cannot wait for the main course.
    startEarly: [{ dish: "zoete-aardappel-asperges", what: "de puree van" }],
    plan: [
      { text: "Begin bij stap 6 van de risotto." },
      {
        text: "Voeg de bouillon toe, en wissel elkaar af bij het roeren.",
        timer: {
          dish: "paddenstoelenrisotto",
          label: "Risotto met bouillon",
          minutes: 25,
        },
      },
      {
        text: "Kook de gnocchi",
        start: GNOCCHI_START,
      },
    ],
  },
  {
    id: "tussen-2",
    name: "Warm tussengerecht",
    prepare: {
      course: "tussen-2",
      time: "19:40",
      label: "Begin met het tweede warme tussengerecht",
    },
    serve: "20:00",
    dishes: [
      {
        id: "coquilles",
        name: "Coquilles",
        text: "met ’nduja en crème van witte bonen",
        contains: ["fish", "meat", "beans", "onion"],
        hasRecipe: true,
        tonight: [
          {
            text: "Maak de crème alvast: stap 2 tot en met 5.",
            ahead: "today",
          },
        ],
      },
      {
        id: "vegan-coquilles",
        name: "Vegan coquilles",
        text: "op zoete-aardappelpuree, met crispy chili",
        contains: ["garlic", "gluten"],
        hasRecipe: true,
        replaces: "coquilles",
      },
    ],
    // Without the names of the dishes, because the main course is still secret.
    plan: [
      {
        text: "Haal het vlees alvast uit de koelkast",
        start: {
          course: "hoofd",
          time: "19:45",
          label: "Vlees uit de koelkast",
        },
      },
      {
        text: "Zet de oven aan op 200 °C",
        start: { course: "hoofd", time: "20:00", label: "Oven aanzetten" },
      },
    ],
  },
  {
    id: "hoofd",
    name: "Hoofdgerecht",
    prepare: {
      course: "hoofd",
      time: "20:15",
      label: "Begin met het hoofdgerecht",
    },
    serve: "21:15",
    dishes: [
      {
        id: "zoete-aardappel-asperges",
        name: "Zoete aardappel en asperges",
        text: "met kikkererwten en pijnboompitten",
        contains: ["garlic", "beans"],
        hasRecipe: true,
        tonight: [
          {
            text: "Zorg dat de puree klaar is",
            start: {
              course: "tussen-2",
              time: "19:40",
              label: "Puree klaar",
              dish: "zoete-aardappel-asperges",
            },
          },
          {
            text: "Een deel van de puree is voor het tweede warme tussengerecht. Maak hem liefst ’s middags al, want dan is het fornuis vrij voor de risotto.",
            ahead: "today",
          },
        ],
      },
      {
        id: "kerriebloemkool",
        name: "Geroosterde kerriebloemkool",
        text: "met tahin en een saus van plantaardige yoghurt en sriracha",
        contains: ["ginger", "garlic"],
        hasRecipe: true,
      },
      {
        id: "pompoentataki",
        name: "Pompoentataki",
        text: "met ponzu en wasabimayonaise",
        contains: [],
        hasRecipe: true,
        tonight: [
          {
            text: "De pompoen staat sinds gisteren in de koelkast. Ga verder bij stap 5.",
            ahead: "yesterday",
          },
        ],
      },
      {
        id: "tonijntataki",
        name: "Tonijntataki",
        text: "met sesam en limoen",
        contains: ["fish"],
        hasRecipe: true,
      },
      {
        id: "beef-tataki",
        name: "Beef tataki teriyaki",
        text: "met truffeltapenade",
        contains: ["meat", "garlic"],
        hasRecipe: true,
      },
      {
        id: "devilled-eggs",
        name: "Koreaanse devilled eggs",
        text: "met wasabi en crispy chili",
        contains: ["animal", "ginger", "garlic", "onion", "gluten"],
        hasRecipe: true,
        tonight: [
          {
            text: "De eieren marineren sinds gisteren. Ga verder bij stap 4.",
            ahead: "yesterday",
          },
        ],
      },
      {
        id: "gemarineerde-zalm",
        name: "Gemarineerde zalm",
        text: "met sojasaus, mirin en sesam",
        contains: ["fish", "onion"],
        hasRecipe: true,
        tonight: [
          {
            text: "Stoom de wortel van stap 2 ruim van tevoren, want bij het hoofdgerecht is de airfryer bezet.",
            ahead: "today",
          },
        ],
      },
    ],
    plan: [
      {
        text: "Rooster 2 bloemkolen in de oven.",
        timer: {
          dish: "kerriebloemkool",
          label: "Bloemkool in de oven",
          minutes: 25,
        },
      },
      {
        text: "Schroei meteen de biefstuk dicht, 1 minuut per kant. Reken op 10 minuten werk.",
      },
      {
        text: "Leg de biefstuk in de vriezer en schroei de tonijn dicht.",
        timer: {
          dish: "beef-tataki",
          label: "Biefstuk in de vriezer",
          minutes: 20,
        },
      },
      {
        text: "Doe de andere 2 bloemkolen in de airfryer",
        start: {
          course: "hoofd",
          time: "20:25",
          label: "Bloemkool in de airfryer doen",
          dish: "kerriebloemkool",
        },
        timer: {
          dish: "kerriebloemkool",
          label: "Bloemkool in de airfryer",
          minutes: 20,
        },
      },
      {
        text: "Bak de kikkererwten en de asperges zodra de pannen vrij zijn. De asperges kunnen ook in de airfryer.",
      },
    ],
  },
  {
    id: "tussen-3",
    name: "Tussengerecht",
    prepare: {
      course: "tussen-3",
      time: "22:00",
      label: "Begin met het laatste tussengerecht",
    },
    serve: "22:20",
    dishes: [
      {
        id: "sgroppino",
        name: "Sgroppino",
        text: "met citroensorbetijs, prosecco en wodka",
        contains: [],
        hasRecipe: true,
        tonight: [
          {
            text: "Doe stap 1 al: zet de prosecco, de wodka en de glazen 3 uur van tevoren koud.",
            ahead: "today",
          },
        ],
      },
    ],
  },
  {
    id: "nagerecht",
    name: "Nagerecht",
    prepare: {
      course: "nagerecht",
      time: "22:45",
      label: "Begin met het nagerecht",
    },
    serve: "23:15",
    dishes: [
      {
        id: "nagerecht",
        name: "Vegan cheesecake",
        text: "veilig voor iedereen",
        contains: [],
      },
    ],
  },
];

export const DISHES = COURSES.flatMap(({ dishes }) => dishes);
