import sys
EMOJI={'Tomate': '🍅', 'Tomate cherry': '🍅', 'Cebolla': '🧅', 'Cebolla morada': '🧅', 'Cebolleta': '🧅', 'Puerro': '🥬', 'Ajo': '🧄', 'Patata': '🥔', 'Boniato': '🍠', 'Zanahoria': '🥕', 'Calabacín': '🥒', 'Berenjena': '🍆', 'Pimiento rojo': '🫑', 'Pimiento verde': '🫑', 'Pepino': '🥒', 'Lechuga': '🥬', 'Canónigos': '🥗', 'Rúcula': '🥗', 'Espinacas': '🥬', 'Brócoli': '🥦', 'Coliflor': '🥦', 'Champiñones': '🍄', 'Calabaza': '🎃', 'Judías verdes': '🫛', 'Apio': '🥬', 'Aguacate': '🥑', 'Limón': '🍋', 'Lima': '🍋', 'Naranja': '🍊', 'Manzana': '🍎', 'Pera': '🍐', 'Plátano': '🍌', 'Fresas': '🍓', 'Uvas': '🍇', 'Melón': '🍈', 'Sandía': '🍉', 'Piña': '🍍', 'Kiwi': '🥝', 'Perejil': '🌿', 'Cilantro': '🌿', 'Albahaca': '🌿', 'Jengibre': '🫚', 'Pechuga de pollo': '🍗', 'Muslos de pollo': '🍗', 'Pollo entero': '🐔', 'Carne picada': '🥩', 'Ternera': '🥩', 'Lomo de cerdo': '🥩', 'Costillas de cerdo': '🍖', 'Chorizo': '🌭', 'Jamón serrano': '🍖', 'Jamón cocido': '🥓', 'Bacon': '🥓', 'Salchichas': '🌭', 'Salmón': '🐟', 'Merluza': '🐟', 'Bacalao': '🐟', 'Gambas': '🦐', 'Mejillones': '🦪', 'Calamares': '🦑', 'Huevos': '🥚', 'Leche': '🥛', 'Nata para cocinar': '🥛', 'Mantequilla': '🧈', 'Yogur natural': '🥛', 'Queso rallado': '🧀', 'Queso parmesano': '🧀', 'Mozzarella': '🧀', 'Queso curado': '🧀', 'Queso fresco': '🧀', 'Queso crema': '🧀', 'Pan de barra': '🥖', 'Pan de molde': '🍞', 'Pan rallado': '🍞', 'Tortillas de trigo': '🫓', 'Masa de pizza': '🍕', 'Hojaldre': '🥐', 'Arroz': '🍚', 'Espaguetis': '🍝', 'Macarrones': '🍝', 'Fideos': '🍜', 'Lasaña': '🍝', 'Garbanzos': '🫘', 'Lentejas': '🫘', 'Alubias': '🫘', 'Harina': '🌾', 'Azúcar': '🍬', 'Levadura': '🧁', 'Tomate triturado': '🥫', 'Atún en lata': '🥫', 'Caldo de pollo': '🍲', 'Aceitunas': '🫒', 'Maíz dulce': '🌽', 'Chocolate negro': '🍫', 'Cacao en polvo': '🍫', 'Avena': '🥣', 'Galletas': '🍪', 'Frutos secos': '🥜', 'Miel': '🍯', 'Aceite de oliva': '🫒', 'Aceite de girasol': '🌻', 'Sal': '🧂', 'Pimienta negra': '🧂', 'Agua': '💧', 'Vinagre': '🍶', 'Pimentón': '🌶️', 'Comino': '🧂', 'Orégano': '🌿', 'Laurel': '🍃', 'Tomillo': '🌿', 'Romero': '🌿', 'Canela': '🧂', 'Curry': '🍛', 'Azafrán': '🌼', 'Nuez moscada': '🌰', 'Salsa de soja': '🍶', 'Mayonesa': '🥚', 'Mostaza': '🌭', 'Ketchup': '🍅', 'Vino blanco': '🍷', 'Guisantes congelados': '🫛', 'Verduras congeladas': '🧊', 'Helado': '🍨', 'Pizza congelada': '🍕', 'Agua mineral': '💧', 'Zumo': '🧃', 'Refrescos': '🥤', 'Cerveza': '🍺', 'Vino tinto': '🍷', 'Café': '☕', 'Té': '🍵', 'Detergente': '🧴', 'Lavavajillas': '🧽', 'Lejía': '🧴', 'Limpiador multiusos': '🧴', 'Bayetas': '🧽', 'Bolsas de basura': '🗑️', 'Papel de cocina': '🧻', 'Papel higiénico': '🧻', 'Gel de ducha': '🧼', 'Champú': '🧴', 'Pasta de dientes': '🪥', 'Desodorante': '🧴', 'Pañuelos': '🤧', 'Pilas': '🔋', 'Papel de aluminio': '📦', 'Papel de horno': '📦', 'Almejas': '🐚', 'Bizcochos de soletilla': '🍪', 'Bonito': '🐟', 'Caldo de pescado': '🍲', 'Guindilla': '🌶️', 'Harina de fuerza': '🌾', 'Leche condensada': '🥫', 'Leche de coco': '🥥', 'Mascarpone': '🧀', 'Piñones': '🌰', 'Tahini': '🫙', 'Alcachofas': '🥬', 'Alcaparras': '🫙', 'Alitas de pollo': '🍗', 'Almendras': '🌰', 'Caldo de verduras': '🍲', 'Carcasas de pollo': '🍗', 'Carrilleras': '🥩', 'Dorada': '🐟', 'Eneldo': '🌿', 'Esencia de vainilla': '🍦', 'Gelatina': '🍮', 'Hueso de jamón': '🍖', 'Langostinos': '🦐', 'Lubina': '🐟', 'Masa quebrada': '🥧', 'Menta': '🌿', 'Morcilla': '🌭', 'Nata para montar': '🥛', 'Pan de hamburguesa': '🍔', 'Pimiento choricero': '🌶️', 'Placas de canelones': '🌯', 'Pulpo': '🐙', 'Queso en lonchas': '🧀', 'Remolacha': '🟣', 'Repollo': '🥬', 'Secreto ibérico': '🥩', 'Sepia': '🦑', 'Solomillo de cerdo': '🥩', 'Sésamo': '🌰', 'Tinta de calamar': '🦑', 'Tocino': '🥓', 'Tomate frito': '🥫', 'Lomo adobado': '🥩', 'Cinta de lomo': '🥩', 'Chuletas de cerdo': '🥩', 'Chuletas de cordero': '🍖', 'Pierna de cordero': '🍖', 'Conejo': '🐇', 'Pavo': '🦃', 'Pechuga de pavo': '🦃', 'Contramuslos de pollo': '🍗', 'Pollo troceado': '🍗', 'Solomillo de ternera': '🥩', 'Entrecot': '🥩', 'Filetes de ternera': '🥩', 'Carne para guisar': '🥩', 'Rabo de toro': '🐂', 'Costillas de ternera': '🍖', 'Codillo': '🍖', 'Panceta': '🥓', 'Hígado': '🥩', 'Magret de pato': '🦆', 'Carne picada de pollo': '🍗', 'Hamburguesas': '🍔', 'Chistorra': '🌭', 'Longaniza': '🌭', 'Butifarra': '🌭', 'Sobrasada': '🌭', 'Salchichón': '🥓', 'Fuet': '🥓', 'Lomo embuchado': '🥓', 'Jamón ibérico': '🍖', 'Lacón': '🍖', 'Pavo en lonchas': '🦃', 'Atún fresco': '🐟', 'Sardinas': '🐟', 'Boquerones': '🐟', 'Gallo': '🐟', 'Rape': '🐟', 'Lenguado': '🐟', 'Rodaballo': '🐟', 'Trucha': '🐟', 'Caballa': '🐟', 'Pez espada': '🐟', 'Salmonete': '🐟', 'Besugo': '🐟', 'Abadejo': '🐟', 'Panga': '🐟', 'Mero': '🐟', 'Cazón': '🐟', 'Salmón ahumado': '🐟', 'Bacalao fresco': '🐟', 'Chipirones': '🦑', 'Berberechos': '🐚', 'Navajas': '🐚', 'Vieiras': '🐚', 'Cigalas': '🦞', 'Bogavante': '🦞', 'Gambas congeladas': '🦐', 'Surimi': '🦀', 'Gulas': '🐟', 'Anchoas': '🐟', 'Sardinas en lata': '🐟', 'Mejillones en escabeche': '🦪', 'Berberechos en lata': '🐚', 'Arroz bomba': '🍚', 'Arroz redondo': '🍚', 'Arroz largo': '🍚', 'Arroz basmati': '🍚', 'Arroz jazmín': '🍚', 'Arroz integral': '🍚', 'Arroz arborio': '🍚', 'Arroz salvaje': '🍚', 'Arroz para sushi': '🍣', 'Arroz vaporizado': '🍚', 'Alubias blancas': '🫘', 'Alubias rojas': '🫘', 'Judiones': '🫘', 'Lentejas rojas': '🫘', 'Lentejas pardinas': '🫘', 'Edamame': '🫛', 'Soja texturizada': '🫘', 'Quinoa': '🌾', 'Cuscús': '🌾', 'Tallarines': '🍝', 'Penne': '🍝', 'Fusilli': '🍝', 'Tortellini': '🍝', 'Ñoquis': '🥔', 'Fideos de arroz': '🍜', 'Setas variadas': '🍄', 'Shiitake': '🍄', 'Espárragos verdes': '🌱', 'Espárragos blancos': '🌱', 'Pimientos de padrón': '🫑', 'Pimientos del piquillo': '🫑', 'Ajos tiernos': '🧄', 'Judías planas': '🫛', 'Nabo': '🥔', 'Chirivía': '🥕', 'Kale': '🥬', 'Endivias': '🥬', 'Cebollino': '🌿', 'Granada': '🍎', 'Mango': '🥭', 'Frambuesas': '🫐', 'Arándanos': '🫐', 'Cerezas': '🍒', 'Melocotón': '🍑', 'Higos': '🍈', 'Mandarinas': '🍊', 'Pomelo': '🍊', 'Coco': '🥥', 'Queso manchego': '🧀', 'Queso de cabra': '🧀', 'Queso azul': '🧀', 'Queso feta': '🧀', 'Burrata': '🧀', 'Ricotta': '🧀', 'Yogur griego': '🥛', 'Kéfir': '🥛', 'Bebida de avena': '🥛', 'Bebida de soja': '🥛', 'Harina integral': '🌾', 'Maicena': '🌽', 'Pan rallado panko': '🍞', 'Caldo de carne': '🍲', 'Pimienta blanca': '🧂', 'Cúrcuma': '🧂', 'Pimentón picante': '🌶️', 'Hierbas provenzales': '🌿', 'Ajo en polvo': '🧄', 'Jengibre molido': '🫚', 'Nueces': '🌰', 'Avellanas': '🌰', 'Pistachos': '🥜', 'Cacahuetes': '🥜', 'Semillas de chía': '🌱', 'Pasas': '🍇', 'Dátiles': '🌴', 'Chocolate con leche': '🍫', 'Azúcar moreno': '🍬', 'Mermelada': '🍓', 'Crema de cacao': '🍫', 'Crema de cacahuete': '🥜', 'Vinagre de Módena': '🍶', 'Salsa de ostras': '🍶', 'Aceite de coco': '🥥', 'Patatas fritas congeladas': '🍟', 'Croquetas congeladas': '🧆', 'Varitas de merluza': '🐟', 'Espinacas congeladas': '🥬', 'Pan congelado': '🥖'}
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
 ("Lomo adobado",C,"g",0,["cinta de lomo adobada","lomo en adobo"]),
 ("Cinta de lomo",C,"g",0,["lomo fresco"]),
 ("Chuletas de cerdo",C,"ud",0,["chuleta de cerdo"]),
 ("Chuletas de cordero",C,"g",0,["chuletillas","chuletas de lechazo"]),
 ("Pierna de cordero",C,"kg",0,["paletilla de cordero"]),
 ("Conejo",C,"ud",0,["conejo troceado"]),
 ("Pavo",C,"g",0,["carne de pavo"]),
 ("Pechuga de pavo",C,"g",0,["filetes de pavo"]),
 ("Contramuslos de pollo",C,"g",0,[]),
 ("Pollo troceado",C,"kg",0,["pollo de corral troceado"]),
 ("Solomillo de ternera",C,"g",0,[]),
 ("Entrecot",C,"ud",0,["chuletón","lomo de vaca"]),
 ("Filetes de ternera",C,"g",0,["filetes","escalopes"]),
 ("Carne para guisar",C,"g",0,["ternera para guisar","morcillo"]),
 ("Rabo de toro",C,"kg",0,["rabo de vaca"]),
 ("Costillas de ternera",C,"kg",0,[]),
 ("Codillo",C,"ud",0,["codillo de cerdo"]),
 ("Panceta",C,"g",0,["panceta fresca"]),
 ("Hígado",C,"g",0,["higado de ternera"]),
 ("Magret de pato",C,"ud",0,["pato"]),
 ("Carne picada de pollo",C,"g",0,["picada de pollo"]),
 ("Hamburguesas",C,"paquete",0,["burguer"]),
 ("Chistorra",C,"g",0,["txistorra"]),
 ("Longaniza",C,"g",0,[]),
 ("Butifarra",C,"ud",0,[]),
 ("Sobrasada",C,"g",0,[]),
 ("Salchichón",C,"g",0,[]),
 ("Fuet",C,"ud",0,[]),
 ("Lomo embuchado",C,"g",0,[]),
 ("Jamón ibérico",C,"g",0,["pata negra"]),
 ("Lacón",C,"g",0,[]),
 ("Pavo en lonchas",C,"paquete",0,["fiambre de pavo"]),
 ("Atún fresco",C,"g",0,["atún rojo"]),
 ("Sardinas",C,"g",0,["sardina"]),
 ("Boquerones",C,"g",0,["boquerón"]),
 ("Gallo",C,"ud",0,[]),
 ("Rape",C,"g",0,[]),
 ("Lenguado",C,"ud",0,[]),
 ("Rodaballo",C,"ud",0,[]),
 ("Trucha",C,"ud",0,[]),
 ("Caballa",C,"ud",0,["verdel"]),
 ("Pez espada",C,"g",0,["emperador"]),
 ("Salmonete",C,"ud",0,[]),
 ("Besugo",C,"ud",0,[]),
 ("Abadejo",C,"g",0,[]),
 ("Panga",C,"g",0,[]),
 ("Mero",C,"g",0,[]),
 ("Cazón",C,"g",0,["adobo de cazón"]),
 ("Salmón ahumado",C,"paquete",0,[]),
 ("Bacalao fresco",C,"g",0,[]),
 ("Chipirones",C,"g",0,["puntillitas","calamarcitos"]),
 ("Berberechos",C,"g",0,[]),
 ("Navajas",C,"g",0,[]),
 ("Vieiras",C,"ud",0,["zamburiñas"]),
 ("Cigalas",C,"g",0,[]),
 ("Bogavante",C,"ud",0,["langosta"]),
 ("Gambas congeladas",Z,"g",0,[]),
 ("Surimi",C,"paquete",0,["palitos de cangrejo","palitos de mar"]),
 ("Gulas",C,"paquete",0,[]),
 ("Anchoas",D,"lata",0,[]),
 ("Sardinas en lata",D,"lata",0,[]),
 ("Mejillones en escabeche",D,"lata",0,[]),
 ("Berberechos en lata",D,"lata",0,[]),
 ("Arroz bomba",D,"kg",0,[]),
 ("Arroz redondo",D,"kg",0,["arroz para paella"]),
 ("Arroz largo",D,"kg",0,[]),
 ("Arroz basmati",D,"kg",0,["basmati"]),
 ("Arroz jazmín",D,"kg",0,["arroz thai"]),
 ("Arroz integral",D,"kg",0,[]),
 ("Arroz arborio",D,"kg",0,["arroz para risotto","carnaroli"]),
 ("Arroz salvaje",D,"g",0,[]),
 ("Arroz para sushi",D,"kg",0,[]),
 ("Arroz vaporizado",D,"kg",0,["arroz que no se pasa"]),
 ("Alubias blancas",D,"g",0,[]),
 ("Alubias rojas",D,"g",0,["judías pintas"]),
 ("Judiones",D,"g",0,["judión de la granja"]),
 ("Lentejas rojas",D,"g",0,["lentejas coral"]),
 ("Lentejas pardinas",D,"g",0,[]),
 ("Edamame",Z,"g",0,[]),
 ("Soja texturizada",D,"g",0,[]),
 ("Quinoa",D,"g",0,["quinua"]),
 ("Cuscús",D,"g",0,["cous cous"]),
 ("Tallarines",D,"paquete",0,[]),
 ("Penne",D,"paquete",0,["macarrones penne"]),
 ("Fusilli",D,"paquete",0,["espirales","hélices"]),
 ("Tortellini",D,"paquete",0,["ravioli","pasta rellena"]),
 ("Ñoquis",D,"paquete",0,["gnocchi"]),
 ("Fideos de arroz",D,"paquete",0,[]),
 ("Setas variadas",F,"g",0,[]),
 ("Shiitake",F,"g",0,[]),
 ("Espárragos verdes",F,"manojo",0,["trigueros"]),
 ("Espárragos blancos",D,"bote",0,[]),
 ("Pimientos de padrón",F,"g",0,["padrón"]),
 ("Pimientos del piquillo",D,"bote",0,["piquillos"]),
 ("Ajos tiernos",F,"manojo",0,["ajetes"]),
 ("Judías planas",F,"g",0,["judía perona"]),
 ("Nabo",F,"ud",0,[]),
 ("Chirivía",F,"ud",0,[]),
 ("Kale",F,"g",0,["col rizada"]),
 ("Endivias",F,"ud",0,["endibia"]),
 ("Cebollino",F,"manojo",0,[]),
 ("Granada",F,"ud",0,[]),
 ("Mango",F,"ud",0,[]),
 ("Frambuesas",F,"g",0,[]),
 ("Arándanos",F,"g",0,[]),
 ("Cerezas",F,"g",0,[]),
 ("Melocotón",F,"ud",0,[]),
 ("Higos",F,"g",0,[]),
 ("Mandarinas",F,"kg",0,["clementinas"]),
 ("Pomelo",F,"ud",0,[]),
 ("Coco",F,"ud",0,[]),
 ("Queso manchego",L,"g",0,["manchego"]),
 ("Queso de cabra",L,"g",0,["rulo de cabra"]),
 ("Queso azul",L,"g",0,["roquefort","cabrales","gorgonzola"]),
 ("Queso feta",L,"g",0,["feta"]),
 ("Burrata",L,"ud",0,[]),
 ("Ricotta",L,"g",0,["requesón"]),
 ("Yogur griego",L,"ud",0,[]),
 ("Kéfir",L,"botella",0,["kefir"]),
 ("Bebida de avena",B,"botella",0,["leche de avena"]),
 ("Bebida de soja",B,"botella",0,["leche de soja"]),
 ("Harina integral",D,"kg",0,[]),
 ("Maicena",D,"paquete",0,["harina de maíz","almidón de maíz"]),
 ("Pan rallado panko",D,"paquete",0,["panko"]),
 ("Caldo de carne",D,"l",0,[]),
 ("Pimienta blanca",E,"bote",0,[]),
 ("Cúrcuma",E,"bote",0,["curcuma"]),
 ("Pimentón picante",E,"bote",0,[]),
 ("Hierbas provenzales",E,"bote",0,[]),
 ("Ajo en polvo",E,"bote",0,[]),
 ("Jengibre molido",E,"bote",0,[]),
 ("Nueces",D,"g",0,["nuez"]),
 ("Avellanas",D,"g",0,[]),
 ("Pistachos",D,"g",0,[]),
 ("Cacahuetes",D,"g",0,["maní"]),
 ("Semillas de chía",D,"g",0,["chia"]),
 ("Pasas",D,"g",0,["uvas pasas"]),
 ("Dátiles",D,"g",0,[]),
 ("Chocolate con leche",D,"ud",0,[]),
 ("Azúcar moreno",D,"kg",0,[]),
 ("Mermelada",D,"bote",0,["confitura"]),
 ("Crema de cacao",D,"bote",0,["nocilla","nutella"]),
 ("Crema de cacahuete",D,"bote",0,["mantequilla de cacahuete"]),
 ("Vinagre de Módena",D,"botella",0,["balsámico"]),
 ("Salsa de ostras",D,"bote",0,[]),
 ("Aceite de coco",D,"bote",0,[]),
 ("Patatas fritas congeladas",Z,"paquete",0,["patatas para freír"]),
 ("Croquetas congeladas",Z,"paquete",0,[]),
 ("Varitas de merluza",Z,"paquete",0,["palitos de pescado"]),
 ("Espinacas congeladas",Z,"paquete",0,[]),
 ("Pan congelado",Z,"paquete",0,["barra para hornear"]),
]
# Catálogo ampliado de supermercado (bebidas, hogar, bebé, mascotas…)
import os as _os
sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
from ingredients_supermercado import extend
extend(ing, EMOJI, cats)
from ingredients_mundo import extend_mundo
extend_mundo(ing, EMOJI)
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
# Recetario público (Cocina / Thermomix / Horno / Airfryer)
# ---------------------------------------------------------------------
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from recipes_cocina import COCINA
from recipes_thermomix import THERMOMIX
from recipes_cocina2 import COCINA2
from recipes_thermomix2 import THERMOMIX2
from recipes_mundo_cocina import MUNDO_COCINA
from recipes_mundo_thermomix import MUNDO_THERMOMIX
from recipes_thermomix3 import THERMOMIX3
from recipes_horno import HORNO
from recipes_airfryer import AIRFRYER
from recipes_espana import ESPANA_COCINA, ESPANA_HORNO, RETAG
names={n for n,*_ in ing}
num=lambda v:"null" if v is None else (str(int(v)) if float(v).is_integer() else str(v))
nul=lambda v:"null" if v in (None,"") else q(str(v))
rid=lambda t:f"md5('janariak:' || {q(t)})::uuid"
plain=lambda st:[dict(text=a,sec=b,temp=None,vel=None,rev=False,tech=None) for a,b in st]
# Las recetas de cocina que se hacen en el horno (etiqueta «Horno») van a la pestaña Horno
oven=lambda r:"Horno" in r["tags"]
nohorno=lambda r:{**r,"tags":[t for t in r["tags"] if t!="Horno"]}
recipes=[("cocina",r,plain(r["st"])) for r in COCINA+COCINA2+MUNDO_COCINA+ESPANA_COCINA if not oven(r)]+\
        [("horno",nohorno(r),plain(r["st"])) for r in COCINA+COCINA2+MUNDO_COCINA+ESPANA_COCINA if oven(r)]+\
        [("thermomix",r,r["st"]) for r in THERMOMIX+THERMOMIX2+MUNDO_THERMOMIX+THERMOMIX3]+\
        [("horno",r,r["st"]) for r in HORNO+ESPANA_HORNO]+\
        [("airfryer",r,r["st"]) for r in AIRFRYER]
# Cocina de origen como primera etiqueta en recetas españolas que ya existían
recipes=[(m,{**r,"tags":[RETAG[r["t"]]]+r["tags"]} if r["t"] in RETAG and RETAG[r["t"]] not in r["tags"] else r,st) for m,r,st in recipes]
assert len({r["t"] for _,r,_ in recipes})==len(recipes), "títulos repetidos"
assert set(RETAG) <= {r["t"] for _,r,_ in recipes}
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
