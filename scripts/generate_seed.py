import sys
EMOJI={'Tomate': '🍅', 'Tomate cherry': '🍅', 'Cebolla': '🧅', 'Cebolla morada': '🧅', 'Cebolleta': '🧅', 'Puerro': '🥬', 'Ajo': '🧄', 'Patata': '🥔', 'Boniato': '🍠', 'Zanahoria': '🥕', 'Calabacín': '🥒', 'Berenjena': '🍆', 'Pimiento rojo': '🫑', 'Pimiento verde': '🫑', 'Pepino': '🥒', 'Lechuga': '🥬', 'Canónigos': '🥗', 'Rúcula': '🥗', 'Espinacas': '🥬', 'Brócoli': '🥦', 'Coliflor': '🥦', 'Champiñones': '🍄', 'Calabaza': '🎃', 'Judías verdes': '🫛', 'Apio': '🥬', 'Aguacate': '🥑', 'Limón': '🍋', 'Lima': '🍋', 'Naranja': '🍊', 'Manzana': '🍎', 'Pera': '🍐', 'Plátano': '🍌', 'Fresas': '🍓', 'Uvas': '🍇', 'Melón': '🍈', 'Sandía': '🍉', 'Piña': '🍍', 'Kiwi': '🥝', 'Perejil': '🌿', 'Cilantro': '🌿', 'Albahaca': '🌿', 'Jengibre': '🫚', 'Pechuga de pollo': '🍗', 'Muslos de pollo': '🍗', 'Pollo entero': '🐔', 'Carne picada': '🥩', 'Ternera': '🥩', 'Lomo de cerdo': '🥩', 'Costillas de cerdo': '🍖', 'Chorizo': '🌭', 'Jamón serrano': '🍖', 'Jamón cocido': '🥓', 'Bacon': '🥓', 'Salchichas': '🌭', 'Salmón': '🐟', 'Merluza': '🐟', 'Bacalao': '🐟', 'Gambas': '🦐', 'Mejillones': '🦪', 'Calamares': '🦑', 'Huevos': '🥚', 'Leche': '🥛', 'Nata para cocinar': '🥛', 'Mantequilla': '🧈', 'Yogur natural': '🥛', 'Queso rallado': '🧀', 'Queso parmesano': '🧀', 'Mozzarella': '🧀', 'Queso curado': '🧀', 'Queso fresco': '🧀', 'Queso crema': '🧀', 'Pan de barra': '🥖', 'Pan de molde': '🍞', 'Pan rallado': '🍞', 'Tortillas de trigo': '🫓', 'Masa de pizza': '🍕', 'Hojaldre': '🥐', 'Arroz': '🍚', 'Espaguetis': '🍝', 'Macarrones': '🍝', 'Fideos': '🍜', 'Lasaña': '🍝', 'Garbanzos': '🫘', 'Lentejas': '🫘', 'Alubias': '🫘', 'Harina': '🌾', 'Azúcar': '🍬', 'Levadura': '🧁', 'Tomate triturado': '🥫', 'Atún en lata': '🥫', 'Caldo de pollo': '🍲', 'Aceitunas': '🫒', 'Maíz dulce': '🌽', 'Chocolate negro': '🍫', 'Cacao en polvo': '🍫', 'Avena': '🥣', 'Galletas': '🍪', 'Frutos secos': '🥜', 'Miel': '🍯', 'Aceite de oliva': '🫒', 'Aceite de girasol': '🌻', 'Sal': '🧂', 'Pimienta negra': '🧂', 'Agua': '💧', 'Vinagre': '🍶', 'Pimentón': '🌶️', 'Comino': '🧂', 'Orégano': '🌿', 'Laurel': '🍃', 'Tomillo': '🌿', 'Romero': '🌿', 'Canela': '🧂', 'Curry': '🍛', 'Azafrán': '🌼', 'Nuez moscada': '🌰', 'Salsa de soja': '🍶', 'Mayonesa': '🥚', 'Mostaza': '🌭', 'Ketchup': '🍅', 'Vino blanco': '🍷', 'Guisantes congelados': '🫛', 'Verduras congeladas': '🧊', 'Helado': '🍨', 'Pizza congelada': '🍕', 'Agua mineral': '💧', 'Zumo': '🧃', 'Refrescos': '🥤', 'Cerveza': '🍺', 'Vino tinto': '🍷', 'Café': '☕', 'Té': '🍵', 'Detergente': '🧴', 'Lavavajillas': '🧽', 'Lejía': '🧴', 'Limpiador multiusos': '🧴', 'Bayetas': '🧽', 'Bolsas de basura': '🗑️', 'Papel de cocina': '🧻', 'Papel higiénico': '🧻', 'Gel de ducha': '🧼', 'Champú': '🧴', 'Pasta de dientes': '🪥', 'Desodorante': '🧴', 'Pañuelos': '🤧', 'Pilas': '🔋', 'Papel de aluminio': '📦', 'Papel de horno': '📦', 'Almejas': '🐚', 'Bizcochos de soletilla': '🍪', 'Bonito': '🐟', 'Caldo de pescado': '🍲', 'Guindilla': '🌶️', 'Harina de fuerza': '🌾', 'Leche condensada': '🥫', 'Leche de coco': '🥥', 'Mascarpone': '🧀', 'Piñones': '🌰', 'Tahini': '🫙', 'Alcachofas': '🥬', 'Alcaparras': '🫙', 'Alitas de pollo': '🍗', 'Almendras': '🌰', 'Caldo de verduras': '🍲', 'Carcasas de pollo': '🍗', 'Carrilleras': '🥩', 'Dorada': '🐟', 'Eneldo': '🌿', 'Esencia de vainilla': '🍦', 'Gelatina': '🍮', 'Hueso de jamón': '🍖', 'Langostinos': '🦐', 'Lubina': '🐟', 'Masa quebrada': '🥧', 'Menta': '🌿', 'Morcilla': '🌭', 'Nata para montar': '🥛', 'Pan de hamburguesa': '🍔', 'Pimiento choricero': '🌶️', 'Placas de canelones': '🌯', 'Pulpo': '🐙', 'Queso en lonchas': '🧀', 'Remolacha': '🟣', 'Repollo': '🥬', 'Secreto ibérico': '🥩', 'Sepia': '🦑', 'Solomillo de cerdo': '🥩', 'Sésamo': '🌰', 'Tinta de calamar': '🦑', 'Tocino': '🥓', 'Tomate frito': '🥫'}
cats = [
 ("frutas-verduras","Frutas y verduras","#4CAF50","apple"),
 ("carne-pescado","Carne y pescado","#E53935","beef"),
 ("lacteos-huevos","Lácteos y huevos","#42A5F5","milk"),
 ("panaderia","Panadería","#F9A825","croissant"),
 ("despensa","Despensa","#8D6E63","wheat"),
 ("especias","Especias y condimentos","#FB8C00","leaf"),
 ("congelados","Congelados","#26C6DA","snowflake"),
 ("bebidas","Bebidas","#7E57C2","cup-soda"),
 ("limpieza","Limpieza","#26A69A","spray-can"),
 ("higiene","Higiene","#EC407A","bath"),
 ("otros","Otros","#9E9E9E","package"),
]
units = [
 ("g","gramos","mass","1"),("kg","kilos","mass","1000"),
 ("ml","mililitros","volume","1"),("cl","centilitros","volume","10"),("l","litros","volume","1000"),
 ("cda","cucharada","volume","15"),("cdta","cucharadita","volume","5"),("taza","taza","volume","240"),
 ("ud","unidades","count","1"),("docena","docena","count","12"),
 ("diente","diente","other","null"),("pizca","pizca","other","null"),("lata","lata","other","null"),
 ("paquete","paquete","other","null"),("manojo","manojo","other","null"),("rodaja","rodaja","other","null"),
 ("bote","bote","other","null"),("botella","botella","other","null"),
]
# name, category, unit, staple, aliases
F="frutas-verduras";C="carne-pescado";L="lacteos-huevos";P="panaderia";D="despensa";E="especias";Z="congelados";B="bebidas";LI="limpieza";H="higiene";O="otros"
ing = [
 ("Tomate",F,"ud",0,["tomates","tomate pera","tomate de ensalada"]),
 ("Tomate cherry",F,"g",0,["tomates cherry","cherrys"]),
 ("Cebolla",F,"ud",0,["cebollas","cebolla blanca"]),
 ("Cebolla morada",F,"ud",0,["cebolla roja"]),
 ("Cebolleta",F,"ud",0,["cebolletas","cebolla tierna"]),
 ("Puerro",F,"ud",0,["puerros"]),
 ("Ajo",F,"diente",0,["ajos","dientes de ajo","cabeza de ajo"]),
 ("Patata",F,"kg",0,["patatas","papa","papas"]),
 ("Boniato",F,"ud",0,["batata","boniatos"]),
 ("Zanahoria",F,"ud",0,["zanahorias"]),
 ("Calabacín",F,"ud",0,["calabacines"]),
 ("Berenjena",F,"ud",0,["berenjenas"]),
 ("Pimiento rojo",F,"ud",0,["pimientos rojos"]),
 ("Pimiento verde",F,"ud",0,["pimientos verdes","pimiento italiano"]),
 ("Pepino",F,"ud",0,["pepinos"]),
 ("Lechuga",F,"ud",0,["lechugas","cogollos","cogollo"]),
 ("Canónigos",F,"g",0,["rúcula y canónigos"]),
 ("Rúcula",F,"g",0,["rucula"]),
 ("Espinacas",F,"g",0,["espinaca"]),
 ("Brócoli",F,"ud",0,["brocoli","brécol"]),
 ("Coliflor",F,"ud",0,[]),
 ("Champiñones",F,"g",0,["champiñón","setas","champis"]),
 ("Calabaza",F,"g",0,[]),
 ("Judías verdes",F,"g",0,["judias verdes","vainas"]),
 ("Apio",F,"ud",0,[]),
 ("Aguacate",F,"ud",0,["aguacates","palta"]),
 ("Limón",F,"ud",0,["limones"]),
 ("Lima",F,"ud",0,["limas"]),
 ("Naranja",F,"ud",0,["naranjas"]),
 ("Manzana",F,"ud",0,["manzanas"]),
 ("Pera",F,"ud",0,["peras"]),
 ("Plátano",F,"ud",0,["plátanos","platano","banana"]),
 ("Fresas",F,"g",0,["fresa","fresones"]),
 ("Uvas",F,"g",0,["uva"]),
 ("Melón",F,"ud",0,["melon"]),
 ("Sandía",F,"ud",0,["sandia"]),
 ("Piña",F,"ud",0,["pina"]),
 ("Kiwi",F,"ud",0,["kiwis"]),
 ("Perejil",F,"manojo",0,["perejil fresco"]),
 ("Cilantro",F,"manojo",0,[]),
 ("Albahaca",F,"manojo",0,["albahaca fresca"]),
 ("Jengibre",F,"g",0,["jengibre fresco"]),
 ("Pechuga de pollo",C,"g",0,["pechugas de pollo","filetes de pollo"]),
 ("Muslos de pollo",C,"ud",0,["contramuslos","muslo de pollo"]),
 ("Pollo entero",C,"ud",0,["pollo"]),
 ("Carne picada",C,"g",0,["carne picada mixta","picada"]),
 ("Ternera",C,"g",0,["filetes de ternera","carne de ternera"]),
 ("Lomo de cerdo",C,"g",0,["lomo","cinta de lomo"]),
 ("Costillas de cerdo",C,"g",0,["costillas"]),
 ("Chorizo",C,"g",0,[]),
 ("Jamón serrano",C,"g",0,["jamon","jamón"]),
 ("Jamón cocido",C,"g",0,["jamón york","jamon york"]),
 ("Bacon",C,"g",0,["beicon","panceta","tocino"]),
 ("Salchichas",C,"ud",0,["salchicha"]),
 ("Salmón",C,"g",0,["salmon","lomos de salmón"]),
 ("Merluza",C,"g",0,["filetes de merluza"]),
 ("Bacalao",C,"g",0,["bacalao desalado"]),
 ("Gambas",C,"g",0,["langostinos","gamba"]),
 ("Mejillones",C,"kg",0,["mejillón"]),
 ("Calamares",C,"g",0,["calamar","sepia"]),
 ("Huevos",L,"ud",0,["huevo"]),
 ("Leche",L,"l",0,["leche entera","leche semidesnatada","leche desnatada"]),
 ("Nata para cocinar",L,"ml",0,["nata","crema de leche","nata líquida"]),
 ("Mantequilla",L,"g",0,["manteca"]),
 ("Yogur natural",L,"ud",0,["yogures","yogur"]),
 ("Queso rallado",L,"g",0,["queso para gratinar","mozzarella rallada"]),
 ("Queso parmesano",L,"g",0,["parmesano","grana padano"]),
 ("Mozzarella",L,"ud",0,["mozzarella fresca"]),
 ("Queso curado",L,"g",0,["queso manchego"]),
 ("Queso fresco",L,"g",0,["queso de burgos"]),
 ("Queso crema",L,"g",0,["philadelphia","queso de untar"]),
 ("Pan de barra",P,"ud",0,["pan","barra de pan","baguette"]),
 ("Pan de molde",P,"paquete",0,["pan bimbo"]),
 ("Pan rallado",P,"g",0,[]),
 ("Tortillas de trigo",P,"paquete",0,["wraps","tortillas mexicanas","fajitas"]),
 ("Masa de pizza",P,"ud",0,["base de pizza"]),
 ("Hojaldre",P,"ud",0,["masa de hojaldre","lámina de hojaldre"]),
 ("Arroz",D,"g",0,["arroz redondo","arroz largo","arroz bomba"]),
 ("Espaguetis",D,"g",0,["spaghetti","espagueti"]),
 ("Macarrones",D,"g",0,["pasta corta","penne"]),
 ("Fideos",D,"g",0,["fideo"]),
 ("Lasaña",D,"paquete",0,["placas de lasaña"]),
 ("Garbanzos",D,"g",0,["garbanzos cocidos"]),
 ("Lentejas",D,"g",0,["lentejas cocidas"]),
 ("Alubias",D,"g",0,["judías blancas","alubias cocidas"]),
 ("Harina",D,"g",0,["harina de trigo"]),
 ("Azúcar",D,"g",0,["azucar","azúcar blanco"]),
 ("Levadura",D,"g",0,["levadura química","levadura de panadería"]),
 ("Tomate triturado",D,"g",0,["tomate frito","salsa de tomate","tomate en lata"]),
 ("Atún en lata",D,"lata",0,["atún","atun"]),
 ("Caldo de pollo",D,"ml",0,["caldo","caldo de verduras"]),
 ("Aceitunas",D,"bote",0,["olivas"]),
 ("Maíz dulce",D,"lata",0,["maíz","maiz"]),
 ("Chocolate negro",D,"g",0,["chocolate"]),
 ("Cacao en polvo",D,"g",0,["cacao"]),
 ("Avena",D,"g",0,["copos de avena"]),
 ("Galletas",D,"paquete",0,["galleta"]),
 ("Frutos secos",D,"g",0,["nueces","almendras"]),
 ("Miel",D,"g",0,[]),
 ("Aceite de oliva",E,"ml",1,["aceite","aove","aceite de oliva virgen extra"]),
 ("Aceite de girasol",E,"ml",1,[]),
 ("Sal",E,"pizca",1,["sal fina"]),
 ("Pimienta negra",E,"pizca",1,["pimienta"]),
 ("Agua",E,"ml",1,[]),
 ("Vinagre",E,"ml",1,["vinagre de vino","vinagre de módena"]),
 ("Pimentón",E,"cdta",0,["pimentón dulce","pimentón de la vera","paprika"]),
 ("Comino",E,"cdta",0,[]),
 ("Orégano",E,"cdta",0,["oregano"]),
 ("Laurel",E,"ud",0,["hoja de laurel"]),
 ("Tomillo",E,"cdta",0,[]),
 ("Romero",E,"cdta",0,[]),
 ("Canela",E,"cdta",0,["canela en polvo"]),
 ("Curry",E,"cdta",0,["curry en polvo"]),
 ("Azafrán",E,"pizca",0,["azafran","colorante"]),
 ("Nuez moscada",E,"pizca",0,[]),
 ("Salsa de soja",E,"ml",0,["soja"]),
 ("Mayonesa",E,"g",0,["mahonesa"]),
 ("Mostaza",E,"g",0,[]),
 ("Ketchup",E,"g",0,["kétchup"]),
 ("Vino blanco",E,"ml",0,["vino blanco para cocinar"]),
 ("Guisantes congelados",Z,"g",0,["guisantes"]),
 ("Verduras congeladas",Z,"g",0,["menestra","salteado de verduras"]),
 ("Helado",Z,"ud",0,["helados"]),
 ("Pizza congelada",Z,"ud",0,[]),
 ("Agua mineral",B,"botella",0,["agua embotellada"]),
 ("Zumo",B,"botella",0,["zumo de naranja"]),
 ("Refrescos",B,"botella",0,["coca cola","refresco"]),
 ("Cerveza",B,"ud",0,["cervezas"]),
 ("Vino tinto",B,"botella",0,["vino"]),
 ("Café",B,"paquete",0,["cafe","café molido","cápsulas"]),
 ("Té",B,"paquete",0,["te","infusiones"]),
 ("Detergente",LI,"botella",0,["detergente lavadora"]),
 ("Lavavajillas",LI,"botella",0,["fairy","pastillas lavavajillas"]),
 ("Lejía",LI,"botella",0,["lejia"]),
 ("Limpiador multiusos",LI,"botella",0,["multiusos"]),
 ("Bayetas",LI,"paquete",0,["bayeta","estropajo"]),
 ("Bolsas de basura",LI,"paquete",0,["bolsas basura"]),
 ("Papel de cocina",LI,"paquete",0,["rollo de cocina"]),
 ("Papel higiénico",H,"paquete",0,["papel wc"]),
 ("Gel de ducha",H,"botella",0,["gel"]),
 ("Champú",H,"botella",0,["champu"]),
 ("Pasta de dientes",H,"ud",0,["dentífrico"]),
 ("Desodorante",H,"ud",0,[]),
 ("Pañuelos",H,"paquete",0,["kleenex","clínex"]),
 ("Pilas",O,"paquete",0,["pila"]),
 ("Papel de aluminio",O,"ud",0,["papel albal","albal"]),
 ("Papel de horno",O,"ud",0,["papel vegetal"]),
 ("Almejas",C,"g",0,["almeja"]),
 ("Bonito",C,"g",0,["bonito del norte","atún fresco"]),
 ("Caldo de pescado",D,"l",0,["fumet"]),
 ("Guindilla",E,"ud",0,["cayena","guindillas"]),
 ("Harina de fuerza",D,"g",0,["harina panificable"]),
 ("Leche condensada",D,"bote",0,[]),
 ("Leche de coco",D,"lata",0,[]),
 ("Mascarpone",L,"g",0,[]),
 ("Piñones",D,"g",0,["piñon"]),
 ("Tahini",D,"bote",0,["tahina","pasta de sésamo"]),
 ("Bizcochos de soletilla",P,"paquete",0,["soletillas","bizcochos"]),
 ("Alcachofas",F,"ud",0,["alcachofa"]),
 ("Alcaparras",D,"bote",0,[]),
 ("Alitas de pollo",C,"g",0,["alitas"]),
 ("Almendras",D,"g",0,["almendra"]),
 ("Caldo de verduras",D,"l",0,[]),
 ("Carcasas de pollo",C,"ud",0,["carcasa de pollo"]),
 ("Carrilleras",C,"g",0,["carrillada", "carrilleras de cerdo"]),
 ("Dorada",C,"ud",0,[]),
 ("Eneldo",E,"manojo",0,[]),
 ("Esencia de vainilla",D,"bote",0,["vainilla", "aroma de vainilla"]),
 ("Gelatina",D,"paquete",0,["hojas de gelatina", "cola de pescado"]),
 ("Hueso de jamón",C,"ud",0,["hueso de caña"]),
 ("Langostinos",C,"g",0,["langostino"]),
 ("Lubina",C,"ud",0,[]),
 ("Masa quebrada",P,"ud",0,[]),
 ("Menta",F,"manojo",0,["hierbabuena"]),
 ("Morcilla",C,"ud",0,[]),
 ("Nata para montar",L,"ml",0,["nata 35%"]),
 ("Pan de hamburguesa",P,"paquete",0,["panecillos"]),
 ("Pimiento choricero",E,"ud",0,["carne de pimiento choricero"]),
 ("Placas de canelones",D,"paquete",0,["canelones"]),
 ("Pulpo",C,"g",0,[]),
 ("Queso en lonchas",L,"paquete",0,["queso de sandwich"]),
 ("Remolacha",F,"ud",0,[]),
 ("Repollo",F,"ud",0,["col"]),
 ("Secreto ibérico",C,"g",0,["secreto"]),
 ("Sepia",C,"g",0,["choco"]),
 ("Solomillo de cerdo",C,"g",0,["solomillo"]),
 ("Sésamo",D,"g",0,["semillas de sésamo"]),
 ("Tinta de calamar",D,"paquete",0,["tinta"]),
 ("Tocino",C,"g",0,["panceta"]),
 ("Tomate frito",D,"bote",0,[]),
]
q=lambda s:"'"+s.replace("'","''")+"'"
out=["-- Janariak · datos semilla: categorías, unidades y catálogo global de ingredientes",
     "-- Idempotente: se puede ejecutar varias veces.",""]
out.append("insert into public.categories (slug, name, color, icon, sort_order) values")
out.append(",\n".join(f"  ({q(s)}, {q(n)}, {q(c)}, {q(i)}, {k})" for k,(s,n,c,i) in enumerate(cats)))
out.append("on conflict (slug) do update set name = excluded.name, color = excluded.color, icon = excluded.icon, sort_order = excluded.sort_order;\n")
out.append("insert into public.units (code, name, kind, to_base) values")
out.append(",\n".join(f"  ({q(c)}, {q(n)}, {q(k)}, {b})" for c,n,k,b in units))
out.append("on conflict (code) do update set name = excluded.name, kind = excluded.kind, to_base = excluded.to_base;\n")
out.append("insert into public.ingredients (name, category_id, default_unit, is_staple, icon)")
out.append("select v.name, c.id, v.unit, v.staple, v.icon from (values")
out.append(",\n".join(f"  ({q(n)}, {q(c)}, {q(u)}, {'true' if s else 'false'}, {q(EMOJI[n])})" for n,c,u,s,_ in ing))
out.append(") as v(name, cat, unit, staple, icon)")
out.append("join public.categories c on c.slug = v.cat")
out.append("on conflict ((coalesce(household_id, '00000000-0000-0000-0000-000000000000'::uuid)), name_norm) do update")
out.append("  set category_id = excluded.category_id, default_unit = excluded.default_unit, is_staple = excluded.is_staple, icon = excluded.icon;\n")
al=[(n,a) for n,_,_,_,aa in ing for a in aa]
out.append("insert into public.ingredient_aliases (ingredient_id, alias)")
out.append("select i.id, v.alias from (values")
out.append(",\n".join(f"  ({q(n)}, {q(a)})" for n,a in al))
out.append(") as v(name, alias)")
out.append("join public.ingredients i on i.name = v.name and i.household_id is null")
out.append("on conflict do nothing;")
# ---------------------------------------------------------------------
# Recetario público (Cocina / Thermomix)
# ---------------------------------------------------------------------
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from recipes_cocina import COCINA
from recipes_thermomix import THERMOMIX
from recipes_cocina2 import COCINA2
from recipes_thermomix2 import THERMOMIX2
names={n for n,*_ in ing}
num=lambda v:"null" if v is None else (str(int(v)) if float(v).is_integer() else str(v))
nul=lambda v:"null" if v in (None,"") else q(str(v))
rid=lambda t:f"md5('janariak:' || {q(t)})::uuid"
recipes=[("cocina",r,[dict(text=a,sec=b,temp=None,vel=None,rev=False,tech=None) for a,b in r["st"]]) for r in COCINA+COCINA2]+\
        [("thermomix",r,r["st"]) for r in THERMOMIX+THERMOMIX2]
R=[];RI=[];RS=[]
for method,r,steps in recipes:
  tags="array["+",".join(q(t) for t in r["tags"])+"]::text[]"
  R.append(f"  ({rid(r['t'])}, {q(r['t'])}, {q(r['desc'])}, {r['s']}, {r['p']}, {r['c']}, {q(r['d'])}::public.difficulty, {tags}, {q(method)}, {q(r['e'])})")
  for k,(n,qty,u,prep,opt) in enumerate(r["i"]):
    assert n in names, (r["t"], n)
    RI.append(f"  ({rid(r['t'])}, {q(n)}, {num(qty)}::numeric, {nul(u)}, {nul(prep)}, {'true' if opt else 'false'}, {k})")
  for k,st in enumerate(steps,1):
    RS.append(f"  ({rid(r['t'])}, {k}, {q(st['text'])}, {num(st['sec'])}::int, {num(st['temp'])}::smallint, {nul(st['vel'])}, {'true' if st['rev'] else 'false'}, {nul(st['tech'])})")
out.append("")
out.append("-- Recetario público: ids deterministas, se rehacen ingredientes y pasos en cada ejecución")
out.append("insert into public.recipes (id, title, description, servings, prep_minutes, cook_minutes, difficulty, tags, method, emoji, visibility, owner_id, household_id) ")
out.append("select v.*, 'public'::public.recipe_visibility, null::uuid, null::uuid from (values")
out.append(",\n".join(R))
out.append(") as v(id, title, description, servings, prep, cook, difficulty, tags, method, emoji)")
out.append("on conflict (id) do update set title = excluded.title, description = excluded.description, servings = excluded.servings,")
out.append("  prep_minutes = excluded.prep_minutes, cook_minutes = excluded.cook_minutes, difficulty = excluded.difficulty,")
out.append("  tags = excluded.tags, method = excluded.method, emoji = excluded.emoji;\n")
ids=",\n".join("  "+rid(r["t"]) for _,r,_ in recipes)
out.append("delete from public.recipe_ingredients where recipe_id in (\n"+ids+");")
out.append("delete from public.recipe_steps where recipe_id in (\n"+ids+");\n")
out.append("insert into public.recipe_ingredients (recipe_id, ingredient_id, quantity, unit_code, preparation, is_optional, sort_order)")
out.append("select v.rid, i.id, v.qty, v.unit, v.prep, v.opt, v.k from (values")
out.append(",\n".join(RI))
out.append(") as v(rid, name, qty, unit, prep, opt, k)")
out.append("join public.ingredients i on i.name = v.name and i.household_id is null;\n")
out.append("insert into public.recipe_steps (recipe_id, position, instruction, duration_seconds, temperature_c, speed, reverse_blade, technique) values")
out.append(",\n".join(RS)+";")
open(sys.argv[1],"w").write("\n".join(out)+"\n")
print(len(ing), len(al), len(recipes))
