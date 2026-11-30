"""Build out/culvers.json from raw/culvers/guide-nutrition-allergen.txt
(pdftotext -layout of Culver's official Nutrition & Allergen Guide PDF, dated 7/2025).

Column order in the PDF (checked on the rendered page header): Calories, Total Fat (g),
Saturated Fat (g), Trans Fat (g), Cholesterol (mg), Sodium (mg), Carbohydrate (g), Dietary Fiber (g),
Sugar (g), Protein (g). This script holds only the pick list.
"""
import json
import re

R = '/tmp/claude-0/-home-user-Workout-App/703b709c-cc5f-5051-ba32-9593537ae205/scratchpad/rest/'
URL = 'https://cdn.culvers.com/menu/docs/guide-nutrition-allergen.pdf'
NUM = r'(?:<\s*\d+|\d[\d,]*(?:\.\d+)?)'
ROW = re.compile(r'^\s*(\S.*?)\s{2,}(' + NUM + r'(?:\s+' + NUM + r'){9})(?:\s|$)')

rows = {}
for line in open(R + 'raw/culvers/guide-nutrition-allergen.txt', encoding='utf-8'):
    m = ROW.match(line)
    if m:
        name = re.sub(r'\s+', ' ', m.group(1)).strip()
        rows.setdefault(name, re.findall(NUM, m.group(2)))   # first occurrence wins


def val(x):
    x = x.replace(' ', '').replace(',', '')
    if x == '<1':
        return 0.5
    assert not x.startswith('<'), x
    x = float(x)
    return int(x) if x == int(x) else x


def facts(name):
    v = rows[name]
    return {'k': val(v[0]), 'p': val(v[9]), 'c': val(v[6]), 'f': val(v[1]), 'na': val(v[5])}


def tidy(n):
    n = re.sub(r'[®™©*]', '', n)
    return re.sub(r'\s+', ' ', n).strip()


def one(name, disp=None):
    return dict({'n': disp or tidy(name)}, **facts(name))


def var(disp, pattern, labels):
    return {'n': disp, 'v': [dict({'s': lab}, **facts(pattern.format(src))) for src, lab in labels]}


SDT = [('Single', 'Single'), ('Double', 'Double'), ('Triple', 'Triple')]
SML = [('Small', 'Small'), ('Medium', 'Medium'), ('Large', 'Large')]
ML = [('Medium', 'Medium'), ('Large', 'Large')]
SC = [('1 Scoop', '1 scoop'), ('2 Scoop', '2 scoop'), ('3 Scoop', '3 scoop')]
MSML = [('Mini', 'Mini')] + SML
groups = [
    {'name': 'ButterBurgers', 'items': [
        var('ButterBurger', 'ButterBurger®, {}', SDT),
        var('ButterBurger Cheese', 'ButterBurger® Cheese, {}', SDT),
        var("The Culver's Deluxe", "The Culver's® Deluxe, {}", SDT),
        var("The Culver's Bacon Deluxe", "The Culver's® Bacon Deluxe, {}", SDT),
        var('Mushroom & Swiss ButterBurger', 'Mushroom & Swiss ButterBurger®, {}', SDT),
        var('Sourdough Melt', 'Sourdough Melt, {}', SDT),
        var('Wisconsin Swiss Melt', 'Wisconsin Swiss Melt, {}', SDT),
    ]},
    {'name': 'Chicken', 'items': [
        var('Chicken Tenders, Original', 'Chicken Tenders, Original - {}',
            [('2 Piece', '2 piece'), ('4 Piece', '4 piece'), ('8 Piece', '8 piece')]),
        var('Chicken Tenders, Buffalo', 'Chicken Tenders, Buffalo - {}',
            [('2 Piece', '2 piece'), ('4 Piece', '4 piece'), ('8 Piece', '8 piece')]),
        one('Crispy Chicken Sandwich'), one('Spicy Crispy Chicken Sandwich'), one('Grilled Chicken Sandwich'),
    ]},
    {'name': 'Seafood', 'items': [
        one('North Atlantic Cod Sandwich'),
        var('North Atlantic Cod Dinner', 'North Atlantic Cod Dinner* - {}',
            [('2 Piece', '2 piece'), ('3 Piece', '3 piece')]),
        var('Butterfly Jumbo Shrimp', 'Butterfly Jumbo Shrimp** - {}',
            [('6 Piece', '6 piece'), ('10 Piece', '10 piece')]),
    ]},
    {'name': 'Sandwiches & Dinners', 'items': [
        one('Beef Pot Roast Sandwich'), one('Pork Loin Sandwich'), one('Grilled Reuben Melt'),
        one('Grilled Cheese'), one('Harvest Veggie Burger'), one('Beef Pot Roast Dinner*'),
        one('Chopped Steak Dinner*'), one('Corn Dog'),
    ]},
    {'name': 'Sides', 'items': [
        var('Wisconsin Cheese Curds', 'Wisconsin Cheese Curds, {}', ML),
        var('Crinkle Cut Fries', 'Crinkle Cut Fries, {}', SML),
        one('Onion Rings, Medium'), one('Chili Cheddar Fries'), one('Pretzel Bites with Cheese Sauce'),
        var('Coleslaw', 'Coleslaw, {}', ML),
        var('Mashed Potatoes & Gravy', 'Mashed Potatoes & Gravy, {}', ML),
        one('Steamed Broccoli'), one('Garden Side Salad'),
    ]},
    {'name': 'Salads', 'items': [
        one('Chicken Cashew Salad with Grilled Chicken'), one('Cranberry Bacon Bleu Salad with Grilled Chicken'),
        one('Garden Fresco Salad with Grilled Chicken'), one('Strawberry Fields Salad with Grilled Chicken'),
    ]},
    {'name': 'Soups', 'items': [
        one("George's® Chili, Medium"), one('Chicken Noodle, Medium', 'Chicken Noodle Soup, Medium'),
        one('Broccoli Cheese, Medium', 'Broccoli Cheese Soup, Medium'),
        one('Tomato Florentine, Medium', 'Tomato Florentine Soup, Medium'),
    ]},
    {'name': 'Fresh Frozen Custard', 'items': [
        var('Vanilla Custard, Dish', 'Vanilla, Dish, {}', SC),
        var('Chocolate Custard, Dish', 'Chocolate, Dish, {}', SC),
        var('Vanilla Custard, Cake Cone', 'Vanilla Cake Cone, {}', SC),
        var('Vanilla Custard, Waffle Cone', 'Vanilla, Waffle Cone, {}', SC),
        var('Turtle Sundae', 'Turtle Sundae, {}', SC),
        var('Caramel Cashew Sundae', 'Caramel Cashew Sundae, {}', SC),
        var('Create Your Own Vanilla Custard Concrete Mixer', 'Create Your Own Vanilla Custard Concrete Mixer®, {}', MSML),
        var('Create Your Own Chocolate Custard Concrete Mixer', 'Create Your Own Chocolate Custard Concrete Mixer®, {}', MSML),
        var('Vanilla Shake', 'Vanilla Shake, {}', SML),
        var('Chocolate Shake', 'Chocolate Shake, {}', SML),
        var('Vanilla Malt', 'Vanilla Malt, {}', SML),
        var("Culver's Root Beer Float", "Culver's® Root Beer Float, {}", SML),
    ]},
    {'name': 'Drinks', 'items': [
        var("Culver's Root Beer", "Culver's® Root Beer, {}", SML),
        var('Coca-Cola', 'Coca-Cola®, {}', SML),
        var('Diet Coke', 'Diet Coke®, {}', SML),
        var('Sprite', 'Sprite®, {}', SML),
        var('Dr Pepper', 'Dr Pepper®, {}', SML),
        var('Minute Maid Lemonade', 'Minute Maid® Lemonade, {}', SML),
        var('Fresh Brewed Sweet Tea', 'Fresh Brewed Sweet Tea, {}', SML),
        one('Chocolate Milk'), one('White Milk'),
    ]},
]
out = {
    'id': 'culvers', 'name': "Culver's", 'source': URL,
    'sources': [URL, 'https://www.culvers.com/nutrition-and-allergen-guide'],
    'asOf': '2025-07', 'asOfNote': 'PDF footer is dated 7/2025',
    'evidence': 'downloaded', 'groups': groups,
}
json.dump(out, open(R + 'out/culvers.json', 'w'), indent=1, ensure_ascii=False)
print('items', sum(len(g['items']) for g in groups))
