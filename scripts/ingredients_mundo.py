# Janariak · productos que necesitan las recetas de cocinas del mundo.
# Se fusionan con el catálogo de generate_seed.py saltando los nombres que ya existan,
# así que si otra lista ya trae el producto, gana esa (categoría, unidad y emoji).
# (nombre, categoría, unidad, básico, alias, emoji)
F="frutas-verduras";C="carne-pescado";L="lacteos-huevos";P="panaderia";D="despensa";E="especias";Z="congelados"
MUNDO = [
 # India y Oriente Medio
 ("Garam masala",E,"bote",0,["garam massala"],"🧂"),
 ("Cardamomo",E,"bote",0,["vainas de cardamomo"],"🌱"),
 ("Clavo",E,"bote",0,["clavo de olor","clavos"],"🌰"),
 ("Cilantro molido",E,"bote",0,["semillas de cilantro","coriandro"],"🧂"),
 ("Semillas de mostaza",E,"bote",0,["mostaza en grano"],"🌱"),
 ("Chile en polvo",E,"bote",0,["cayena molida","chili en polvo","guindilla molida"],"🌶️"),
 ("Ras el hanout",E,"bote",0,["ras al hanut"],"🧂"),
 ("Zumaque",E,"bote",0,["sumac"],"🧂"),
 ("Ghee",L,"bote",0,["mantequilla clarificada"],"🧈"),
 ("Paneer",L,"g",0,["queso paneer"],"🧀"),
 ("Harina de garbanzo",D,"g",0,["besan"],"🌾"),
 ("Pan naan",P,"paquete",0,["naan"],"🫓"),
 ("Pan de pita",P,"paquete",0,["pita","pan árabe"],"🫓"),
 ("Anacardos",D,"g",0,["anacardo","castañas de cajú"],"🥜"),
 ("Bulgur",D,"g",0,["trigo bulgur"],"🌾"),
 ("Harissa",D,"bote",0,[],"🌶️"),
 ("Pasta de tamarindo",D,"bote",0,["tamarindo"],"🫙"),
 # Sudeste asiático
 ("Salsa de pescado",D,"botella",0,["nam pla","nuoc mam"],"🍶"),
 ("Pasta de curry",D,"bote",0,["pasta de curry rojo","pasta de curry verde","pasta de curry amarillo"],"🍛"),
 ("Citronela",F,"ud",0,["hierba limón","lemongrass","limoncillo"],"🌾"),
 ("Chile fresco",F,"ud",0,["chile rojo","chile ojo de pájaro","guindilla fresca","chiles"],"🌶️"),
 ("Brotes de soja",F,"g",0,["germinados de soja","brotes de judía mungo"],"🌱"),
 ("Papel de arroz",D,"paquete",0,["obleas de arroz"],"⚪"),
 # China, Japón y Corea
 ("Tofu",D,"g",0,["tofu firme","queso de soja"],"⬜"),
 ("Fideos chinos",D,"paquete",0,["noodles","fideos de huevo","fideos de trigo","fideos ramen"],"🍜"),
 ("Fideos udon",D,"paquete",0,["udon"],"🍜"),
 ("Pak choi",F,"ud",0,["bok choy","col china"],"🥬"),
 ("Aceite de sésamo",D,"botella",0,["aceite de sesamo tostado"],"🫙"),
 ("Vinagre de arroz",D,"botella",0,["vinagre para sushi"],"🍶"),
 ("Mirin",D,"botella",0,["vino de arroz dulce"],"🍶"),
 ("Salsa hoisin",D,"bote",0,["hoisin"],"🫙"),
 ("Salsa teriyaki",D,"botella",0,["teriyaki"],"🍶"),
 ("Sriracha",D,"botella",0,["salsa sriracha"],"🌶️"),
 ("Anís estrellado",E,"bote",0,["badiana"],"⭐"),
 ("Cinco especias chinas",E,"bote",0,["cinco especias"],"🧂"),
 ("Pasta de miso",D,"g",0,["miso","miso blanco"],"🫙"),
 ("Algas nori",D,"paquete",0,["nori","alga nori"],"🟩"),
 ("Wasabi",D,"ud",0,[],"🟢"),
 ("Gochujang",D,"bote",0,["pasta de pimiento coreana"],"🌶️"),
 ("Kimchi",D,"bote",0,["kimchee"],"🥬"),
 ("Obleas para gyozas",P,"paquete",0,["masa de gyoza","obleas de wonton"],"🥟"),
 # América
 ("Tortillas de maíz",P,"paquete",0,["tortillas de maíz mexicanas"],"🫓"),
 ("Frijoles negros",D,"g",0,["alubias negras","porotos negros"],"🫘"),
 ("Jalapeños",D,"bote",0,["jalapeño"],"🌶️"),
 ("Chipotle",D,"lata",0,["chiles chipotle","chipotle en adobo"],"🌶️"),
 ("Queso cheddar",L,"g",0,["cheddar"],"🧀"),
 ("Crema agria",L,"g",0,["nata agria","sour cream"],"🥛"),
 ("Ají amarillo",D,"bote",0,["pasta de ají amarillo"],"🌶️"),
 ("Harina de maíz precocida",D,"kg",0,["harina pan","harina para arepas"],"🌽"),
 ("Dulce de leche",D,"bote",0,["cajeta"],"🍮"),
 ("Plátano macho",F,"ud",0,["plátano para freír","plantain"],"🍌"),
 ("Sirope de arce",D,"botella",0,["jarabe de arce","maple"],"🍁"),
 # Europa
 ("Pepinillos",D,"bote",0,["pepinillos en vinagre"],"🥒"),
 ("Chucrut",D,"bote",0,["sauerkraut"],"🥬"),
 ("Queso gruyère",L,"g",0,["gruyere","emmental"],"🧀"),
 ("Carne picada de cordero",C,"g",0,["cordero picado"],"🥩"),
 # Repostería
 ("Cuajada en polvo",D,"paquete",0,["sobres de cuajada","royal cuajada"],"🍮"),
 ("Caramelo líquido",D,"bote",0,["caramelo para flan"],"🍯"),
 # España y País Vasco (recipes_espana.py)
 ("Chuletón de vaca",C,"kg",0,["txuleta","chuleta de vaca","chuletón"],"🥩"),
 ("Pimientos de Gernika",F,"g",0,["pimientos de guernica","pimiento de gernika"],"🫑"),
 ("Manteca de cerdo",D,"g",0,["manteca","manteca colorá"],"🧈"),
 ("Miel de caña",D,"bote",0,["melaza de caña","miel de caña de azúcar"],"🍯"),
 ("Cuajo",L,"botella",0,["cuajo líquido"],"💧"),
]


import unicodedata


def _norm(s):
    return "".join(ch for ch in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(ch) != "Mn").strip()


def extend_mundo(ing, emoji):
    """Añade al catálogo los productos de MUNDO que aún no estén (por nombre)."""
    have = {_norm(n) for n, *_ in ing}
    alias = {_norm(a) for *_, aa in ing for a in aa}
    for n, c, u, s, a, e in MUNDO:
        if _norm(n) in have:
            continue
        a = [x for x in a if _norm(x) not in have | alias]
        ing.append((n, c, u, s, a))
        emoji.setdefault(n, e)
        have.add(_norm(n))
        alias.update(_norm(x) for x in a)
