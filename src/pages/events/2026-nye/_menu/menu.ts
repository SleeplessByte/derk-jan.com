import type { Content } from "./diets";
import type { Slot } from "./evening";

/** Something to do. The page writes "om" and the time of `start` after the text. */
interface Task {
  text: string;
  start?: { time: string; label: string; dish?: string };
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

/** Guests can read the id of a secret course in the page, so it names no dish. */
export interface Course extends Slot {
  /** The time in Amsterdam at which the cooks start. */
  prepare?: string;
  dishes: Dish[];
  /** Dishes of a later course that need work during this one. */
  startEarly?: { dish: string; what: string }[];
  /** What to do in which order, when several dishes share the kitchen. */
  plan?: (Task & {
    /** The same label as in the recipe of the dish, so that both are one timer. */
    timer?: { dish: string; label: string; minutes: number };
  })[];
}

// The recipe and the order of the kitchen show the same timer.
const GNOCCHI_START = {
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
      { id: "vleesjes", name: "Vleesjes", contains: ["meat"] },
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
    prepare: "18:00",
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
    prepare: "18:45",
    serve: "19:30",
    dishes: [
      {
        id: "paddenstoelenrisotto",
        name: "Risotto met paddenstoelen",
        text: "met truffelolie, pancetta en pittige kiemgroenten",
        contains: ["onion", "garlic", "meat"],
        hasRecipe: true,
        tonight: [
          { text: "Doe stap 1 tot en met 5 vooraf, vanaf 12:00." },
          {
            text: "Begin met stap 6",
            start: { time: "18:45", label: "Begin om 18:45" },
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
    prepare: "19:40",
    serve: "20:00",
    dishes: [
      {
        id: "coquilles",
        name: "Coquilles",
        text: "met ’nduja en crème van witte bonen",
        contains: ["fish", "meat", "beans", "onion"],
        hasRecipe: true,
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
        start: { time: "19:45", label: "Vlees uit de koelkast" },
      },
      {
        text: "Zet de oven aan op 200 °C",
        start: { time: "20:00", label: "Oven aanzetten" },
      },
    ],
  },
  {
    id: "hoofd",
    name: "Hoofdgerecht",
    prepare: "20:15",
    serve: "21:15",
    dishes: [
      {
        id: "zoete-aardappel-asperges",
        name: "Zoete aardappel en asperges",
        text: "met kikkererwten en pijnboompitten",
        contains: ["garlic", "beans", "gluten"],
        hasRecipe: true,
        tonight: [
          {
            text: "Zorg dat de puree klaar is",
            start: {
              time: "19:40",
              label: "Puree klaar",
              dish: "zoete-aardappel-asperges",
            },
          },
          {
            text: "Een deel van de puree is voor het tussengerecht van 20:00. Maak hem liefst ’s middags al, want dan is het fornuis vrij voor de risotto.",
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
      },
      {
        id: "gemarineerde-zalm",
        name: "Gemarineerde zalm",
        text: "met sojasaus, mirin en sesam",
        contains: ["fish", "onion"],
        hasRecipe: true,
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
    prepare: "22:00",
    serve: "22:20",
    dishes: [
      {
        id: "sgroppino",
        name: "Sgroppino",
        text: "met citroensorbetijs, prosecco en wodka",
        contains: [],
        hasRecipe: true,
      },
    ],
  },
  {
    id: "nagerecht",
    name: "Nagerecht",
    prepare: "22:45",
    serve: "23:15",
    dishes: [
      {
        id: "nagerecht",
        name: "Verrassing",
        text: "veilig voor iedereen",
        contains: [],
      },
    ],
  },
];

export const DISHES = COURSES.flatMap(({ dishes }) => dishes);
