"""Catálogo ampliado de supermercado (categorías, productos y alias).

Cada producto: "Nombre|emoji|unidad"; si falta emoji o unidad se usa el de la categoría.
extend() lo fusiona con la lista `ing` de generate_seed.py sin duplicar nombres.
"""
import unicodedata

# Orden = orden de las secciones en la lista (recorrido típico del súper)
CATEGORIES = [
 ("frutas-verduras","Frutas y verduras","#4CAF50","apple"),
 ("carne-pescado","Carne y pescado","#E53935","beef"),
 ("lacteos-huevos","Lácteos y huevos","#42A5F5","milk"),
 ("panaderia","Panadería","#F9A825","croissant"),
 ("desayuno","Desayuno y dulces","#A1887F","coffee"),
 ("despensa","Despensa","#8D6E63","wheat"),
 ("especias","Especias y condimentos","#FB8C00","leaf"),
 ("aperitivos","Aperitivos y snacks","#FFB300","popcorn"),
 ("congelados","Congelados","#26C6DA","snowflake"),
 ("bebidas","Bebidas","#7E57C2","cup-soda"),
 ("bodega","Bodega","#AD1457","wine"),
 ("limpieza","Limpieza","#26A69A","spray-can"),
 ("hogar","Hogar","#5C6BC0","lamp"),
 ("higiene","Higiene y parafarmacia","#EC407A","bath"),
 ("bebe","Bebé","#F48FB1","baby"),
 ("mascotas","Mascotas","#6D4C41","paw-print"),
 ("otros","Otros","#9E9E9E","package"),
]

# Productos que ya existían y encajan mejor en una sección nueva
MOVE = {"Café":"desayuno","Té":"desayuno","Galletas":"desayuno","Cacao en polvo":"desayuno","Mermelada":"desayuno",
        "Crema de cacao":"desayuno","Miel":"desayuno","Avena":"desayuno","Cerveza":"bodega","Vino tinto":"bodega",
        "Pilas":"hogar","Papel de aluminio":"hogar","Papel de horno":"hogar"}


CATS = {
'frutas-verduras': ('🥬','ud', """
Patata nueva|🥔|kg; Patata para freír|🥔|kg; Ajo morado|🧄|ud; Cabeza de ajos|🧄|ud; Tomate rama|🍅|kg; Tomate pera|🍅|kg; Tomate raf|🍅|kg; Tomate de ensalada|🍅|kg;
Pimiento amarillo|🫑; Pimiento italiano|🫑; Lechuga iceberg|🥬; Lechuga romana|🥬; Cogollos|🥬; Ensalada en bolsa|🥗|paquete; Brotes tiernos|🥗|paquete; Escarola|🥬;
Col lombarda|🥬; Coles de Bruselas|🥬|g; Acelgas|🥬|manojo; Grelos|🥬|manojo; Borraja|🥬|manojo; Cardo|🥬; Rábanos|🌶️|manojo; Hinojo|🌿; Pak choi|🥬;
Maíz en mazorca|🌽; Guisantes frescos|🫛|g; Habas frescas|🫛|g; Champiñón laminado|🍄|paquete; Setas de cardo|🍄|g; Boletus|🍄|g; Portobello|🍄|ud;
Calabaza violín|🎃; Batata|🍠; Yuca|🥔; Cebolla dulce|🧅; Chalota|🧅; Jengibre fresco|🫚|g; Guindilla fresca|🌶️; Jalapeños|🌶️; Hierbabuena|🌿|manojo; Estragón|🌿|manojo;
Manzana golden|🍏|kg; Manzana fuji|🍎|kg; Manzana pink lady|🍎|kg; Manzana reineta|🍏|kg; Manzana verde|🍏|kg; Pera conferencia|🍐|kg; Pera ercolina|🍐|kg;
Plátano de Canarias|🍌|kg; Banana|🍌|kg; Naranja de zumo|🍊|kg; Naranja de mesa|🍊|kg; Clementinas|🍊|kg; Limones|🍋|kg; Uva blanca|🍇|kg; Uva negra|🍇|kg; Uva sin pepitas|🍇|kg;
Nectarina|🍑|kg; Paraguayo|🍑|kg; Albaricoque|🍑|kg; Ciruelas|🫐|kg; Moras|🫐|g; Grosellas|🍒|g; Papaya|🥭; Maracuyá|🥭; Chirimoya|🍏; Caqui|🍅; Níspero|🍑|kg;
Melón piel de sapo|🍈; Melón cantalupo|🍈; Sandía sin pepitas|🍉; Fruta troceada|🍉|paquete; Macedonia|🍓|paquete; Pitaya|🐉; Lichis|🍒|g; Fresones|🍓|g; Frutos rojos|🫐|paquete;
Aguacate maduro|🥑; Pepinillos frescos|🥒; Zanahoria rallada|🥕|paquete; Verduras para sopa|🥕|paquete; Verduras para wok|🥢|paquete; Pisto fresco|🍆|paquete; Germinados|🌱|paquete; Patatas peladas|🥔|paquete
"""),
'carne-pescado': ('🥩','g', """
Pechuga de pollo fileteada|🍗|g; Pollo asado|🍗|ud; Nuggets de pollo|🍗|paquete; Brochetas de pollo|🍢|paquete; Cordero lechal|🍖|kg; Paletilla de cordero|🍖|kg; Cabrito|🍖|kg;
Chuletón|🥩|g; Lomo alto|🥩|g; Cachopo|🥩|ud; Escalopes|🥩|g; San Jacobos|🥩|paquete; Flamenquines|🥩|paquete; Albóndigas|🧆|paquete; Carne picada mixta|🥩|g; Carne picada de cerdo|🥩|g;
Pinchos morunos|🍢|paquete; Presa ibérica|🥩|g; Pluma ibérica|🥩|g; Abanico ibérico|🥩|g; Cochinillo|🐖|kg; Salchichas frescas|🌭|paquete; Salchichas de Frankfurt|🌭|paquete; Morcilla de Burgos|🌭|ud;
Mortadela|🥓|g; Chopped|🥓|g; Salami|🥓|g; Pepperoni|🍕|g; Cecina|🥓|g; Paleta ibérica|🍖|g; Jamón ibérico de bellota|🍖|g; Pechuga de pollo en lonchas|🍗|paquete; Jamón york|🍖|paquete;
Foie gras|🦆|ud; Paté|🥫|ud; Chicharrones|🥓|paquete; Callos|🥘|g; Morro|🥘|g; Manitas de cerdo|🐖|kg;
Merluza en filetes|🐟|g; Rodajas de merluza|🐟|g; Salmón en lomos|🐟|g; Salmón noruego|🐟|g; Bacalao desalado|🐟|g; Bacalao salado|🐟|g; Corvina|🐟|g; Platija|🐟|g; Pescadilla|🐟|g;
Jureles|🐟|g; Bonito del norte fresco|🐟|g; Langosta|🦞|ud; Centollo|🦀|ud; Buey de mar|🦀|ud; Nécoras|🦀|g; Percebes|🦐|g; Ostras|🦪|ud; Zamburiñas|🐚|g; Almejas finas|🐚|g;
Gambas peladas|🦐|g; Gamba roja|🦐|g; Carabineros|🦐|g; Pulpo cocido|🐙|g; Calamar en anillas|🦑|g; Chocos|🦑|g; Huevas de pescado|🐟|g; Anguila|🐟|g; Mariscada|🦐|paquete
"""),
'lacteos-huevos': ('🥛','ud', """
Leche entera|🥛|l; Leche semidesnatada|🥛|l; Leche desnatada|🥛|l; Leche sin lactosa|🥛|l; Leche fresca|🥛|l; Leche en polvo|🥛|bote; Leche evaporada|🥛|bote; Batido de chocolate|🍫|ud; Batido de fresa|🍓|ud;
Huevos camperos|🥚|docena; Huevos ecológicos|🥚|docena; Huevos de codorniz|🥚|paquete; Claras de huevo|🥚|botella;
Yogur de sabores|🍶|paquete; Yogur desnatado|🍶|paquete; Yogur azucarado|🍶|paquete; Yogur líquido|🍶|paquete; Yogur bífidus|🍶|paquete; Yogur proteico|🍶|paquete; Yogur de soja|🍶|paquete; Actimel|🍶|paquete;
Natillas|🍮|paquete; Flan|🍮|paquete; Arroz con leche|🍚|paquete; Cuajada|🍶|paquete; Petit suisse|🍶|paquete; Postre de chocolate|🍫|paquete; Mousse|🍫|paquete; Gelatina de sabores|🍮|paquete; Requesón|🧀|ud;
Margarina|🧈|ud; Mantequilla sin sal|🧈|ud; Nata montada en spray|🍦|ud;
Queso semicurado|🧀|g; Queso tierno|🧀|g; Queso viejo|🧀|g; Queso de Burgos|🧀|ud; Queso brie|🧀|ud; Queso camembert|🧀|ud; Queso emmental|🧀|g; Queso gouda|🧀|g; Queso edam|🧀|g; Queso cheddar|🧀|g;
Queso roquefort|🧀|g; Queso gorgonzola|🧀|g; Queso de tetilla|🧀|ud; Queso idiazábal|🧀|g; Queso torta del Casar|🧀|ud; Queso para untar|🧀|ud; Quesitos|🧀|paquete; Queso para fundir|🧀|paquete; Queso halloumi|🧀|ud; Queso cottage|🧀|ud; Mozzarella rallada|🧀|paquete
"""),
'panaderia': ('🥖','ud', """
Pan integral|🍞; Pan de centeno|🍞; Pan de semillas|🍞; Pan sin gluten|🍞; Pan de molde integral|🍞; Pan de molde sin corteza|🍞; Baguette|🥖; Chapata|🥖; Pan gallego|🍞; Hogaza|🍞; Pan de payés|🍞;
Panecillos|🥯|paquete; Pan de perrito|🌭|paquete; Pan de pita|🫓|paquete; Pan naan|🫓|paquete; Pan tostado|🍞|paquete; Biscotes|🍞|paquete; Picos de pan|🥖|paquete; Colines|🥖|paquete; Regañás|🥖|paquete;
Croissants|🥐|paquete; Napolitanas de chocolate|🥐|paquete; Magdalenas|🧁|paquete; Bollos de leche|🥐|paquete; Donuts|🍩|paquete; Ensaimada|🥐; Palmeras|🥐|paquete; Sobaos|🧁|paquete; Bizcocho|🍰;
Brioche|🍞; Pan de leche|🍞|paquete; Tortitas mexicanas|🌮|paquete; Tacos|🌮|paquete; Nachos para tacos|🌮|paquete; Pan de ajo|🥖; Empanada|🥧; Empanadillas|🥟|paquete; Tarta|🎂; Roscón|🎂; Pasta brick|🥟|paquete; Obleas para empanadillas|🥟|paquete
"""),
'desayuno': ('🥣','paquete', """
Cereales|🥣; Cereales de chocolate|🥣; Copos de maíz|🥣; Muesli|🥣; Granola|🥣; Cereales integrales|🥣; Copos de avena|🥣; Barritas de cereales|🍫;
Galletas María|🍪; Galletas digestive|🍪; Galletas con chocolate|🍪; Galletas integrales|🍪; Galletas rellenas|🍪; Cookies|🍪; Tortitas de arroz|🍘; Tortitas de maíz|🍘;
Café molido|☕; Café en grano|☕; Café soluble|☕|bote; Cápsulas de café|☕; Café descafeinado|☕; Cacao soluble|🍫|bote; Infusiones|🍵; Manzanilla|🍵; Poleo menta|🍵; Té verde|🍵; Té rojo|🍵; Rooibos|🍵;
Leche condensada en tubo|🥛|ud; Crema de avellanas|🌰|bote; Mermelada de fresa|🍓|bote; Mermelada de melocotón|🍑|bote; Confitura|🍯|bote; Membrillo|🍐|ud; Sirope de arce|🍁|botella; Sirope de agave|🍯|botella; Edulcorante|🧂|bote; Sacarina|🧂|bote; Azúcar glas|🍚
"""),
'despensa': ('🥫','paquete', """
Arroz largo vaporizado|🍚; Arroz para paella|🍚; Arroz vasito|🍚; Pasta|🍝; Pasta integral|🍝; Pasta sin gluten|🍝; Pasta fresca|🍝; Espirales|🍝; Lazos|🍝; Pajaritas|🍝; Tagliatelle|🍝; Ravioli|🍝; Fideos de sopa|🍜; Fideos chinos|🍜; Noodles instantáneos|🍜;
Sopa de sobre|🍜; Crema de verduras|🥣|ud; Gazpacho|🍅|ud; Salmorejo|🍅|ud; Caldo de cocido|🥣|ud; Pastillas de caldo|🧂;
Garbanzos cocidos|🫘|bote; Lentejas cocidas|🫘|bote; Alubias cocidas|🫘|bote; Fabada en lata|🥫|lata; Cocido en lata|🥫|lata; Lentejas guisadas|🥫|lata; Albóndigas en salsa|🥫|lata; Callos en lata|🥫|lata;
Tomate natural|🍅|lata; Tomate concentrado|🍅|lata; Salsa de tomate|🍅|bote; Salsa boloñesa|🍝|bote; Salsa carbonara|🍝|bote; Salsa pesto|🌿|bote; Salsa barbacoa|🍖|bote; Salsa brava|🌶️|bote; Alioli|🧄|bote; Salsa César|🥗|bote; Salsa rosa|🥫|bote; Salsa tártara|🥫|bote; Salsa picante|🌶️|botella; Tabasco|🌶️|botella; Sriracha|🌶️|botella; Salsa teriyaki|🥢|botella; Salsa agridulce|🥢|bote; Guacamole|🥑|ud; Hummus|🫘|ud; Mayonesa light|🥚|bote; Salsa de yogur|🥛|bote; Salsa de queso|🧀|bote; Salsa Perrins|🥫|botella;
Atún en aceite de oliva|🐟|lata; Atún al natural|🐟|lata; Bonito del norte|🐟|lata; Ventresca|🐟|lata; Caballa en lata|🐟|lata; Melva|🐟|lata; Navajas en lata|🐚|lata; Almejas en lata|🐚|lata; Pulpo en lata|🐙|lata; Calamares en su tinta|🦑|lata; Zamburiñas en lata|🐚|lata; Paté de atún|🐟|lata; Huevas en lata|🐟|lata; Sardinillas|🐟|lata;
Pimientos asados|🫑|bote; Alcachofas en conserva|🥫|bote; Champiñones en lata|🍄|lata; Judías verdes en conserva|🫛|bote; Guisantes en conserva|🫛|bote; Menestra en conserva|🥫|bote; Palmitos|🥫|lata; Pepinillos|🥒|bote; Banderillas|🌶️|bote; Cebollitas en vinagre|🧅|bote; Aceitunas rellenas|🫒|lata; Aceitunas negras|🫒|lata; Aceitunas sin hueso|🫒|lata; Altramuces|🫘|bote; Tomates secos|🍅|bote;
Melocotón en almíbar|🍑|lata; Piña en almíbar|🍍|lata; Macedonia en almíbar|🍒|lata; Frutas confitadas|🍒;
Aceite de oliva virgen extra|🫒|botella; Aceite de oliva suave|🫒|botella; Aceite de sésamo|🫒|botella; Aceite en spray|🫒|ud; Vinagre de vino|🍷|botella; Vinagre de manzana|🍎|botella; Vinagre de Jerez|🍷|botella;
Harina de maíz|🌽; Harina de garbanzo|🫘; Harina sin gluten|🌾; Harina para rebozar|🌾; Harina de almendra|🌰; Levadura química|🧁|paquete; Levadura fresca|🍞|ud; Bicarbonato|🧂|bote; Azúcar blanco|🍚|kg; Azúcar de caña|🍚|kg; Panela|🍚;
Preparado para bizcocho|🍰; Preparado para tortitas|🥞; Preparado para flan|🍮; Pepitas de chocolate|🍫; Cobertura de chocolate|🍫; Fideos de colores|🌈; Colorante alimentario|🎨|bote; Pan de especias|🍞;
Puré de patatas|🥔; Copos de puré|🥔; Tortilla de patatas|🍳|ud; Platos preparados|🍱|ud; Pizza fresca|🍕|ud; Lasaña preparada|🍝|ud; Gazpacho en brik|🍅|ud;
Semillas de lino|🌱; Semillas de calabaza|🌱; Pipas de girasol|🌻; Anacardos|🥜; Nueces de macadamia|🌰; Castañas|🌰; Ciruelas pasas|🫐; Orejones|🍑; Arándanos deshidratados|🫐; Higos secos|🫐; Coco rallado|🥥;
Tofu|🧈|ud; Seitán|🧈|ud; Tempeh|🧈|ud; Algas nori|🌿; Salsa de pescado|🐟|botella; Leche de coco en lata|🥥|lata; Pasta de curry|🍛|bote; Wasabi|🌿|ud; Jengibre encurtido|🫚|bote; Kit de fajitas|🌮; Kit de burritos|🌯; Frijoles|🫘|lata; Chili con carne|🌶️|lata
"""),
'especias': ('🧂','bote', """
Sal fina|🧂|kg; Sal gorda|🧂|kg; Sal en escamas|🧂; Sal yodada|🧂|kg; Sal de ajo|🧂; Pimienta molida|🧂; Pimienta en grano|🧂; Pimienta de cayena|🌶️; Guindilla molida|🌶️; Chile en polvo|🌶️; Pimentón de la Vera|🌶️;
Perejil seco|🌿; Albahaca seca|🌿; Eneldo seco|🌿; Cebolla en polvo|🧅; Clavo|🌰; Cardamomo|🌿; Anís estrellado|⭐; Matalahúva|🌿; Garam masala|🍛; Ras el hanout|🍛; Comino molido|🧂; Canela en rama|🪵; Canela molida|🧂;
Sazonador para carne|🍖; Sazonador para pescado|🐟; Especias para paella|🥘; Colorante para paella|🥘|paquete; Especias para pollo|🍗; Especias mexicanas|🌮; Hierbas italianas|🌿; Finas hierbas|🌿; Vainilla en rama|🌿|ud; Azúcar avainillado|🍚|paquete; Mostaza de Dijon|🌭; Mostaza antigua|🌭
"""),
'aperitivos': ('🍿','paquete', """
Patatas fritas de bolsa|🥔; Patatas fritas onduladas|🥔; Patatas al punto de sal|🥔; Patatas sabor jamón|🥔; Snacks de maíz|🌽; Gusanitos|🌽; Ganchitos|🌽; Nachos|🌮; Tortilla chips|🌮; Palomitas|🍿; Palomitas para microondas|🍿;
Cortezas|🥓; Torreznos|🥓; Aceitunas aliñadas|🫒|bote; Banderillas picantes|🌶️|bote; Pistachos tostados|🥜; Almendras tostadas|🥜; Almendras fritas|🥜; Cacahuetes salados|🥜; Cóctel de frutos secos|🥜; Kikos|🌽; Pipas|🌻; Pipas peladas|🌻; Garbanzos tostados|🫘; Habas fritas|🫘;
Galletas saladas|🍘; Crackers|🍘; Grissinis|🥖; Rosquilletas|🥖; Pretzels|🥨;
Chocolate blanco|🍫|ud; Chocolate con almendras|🍫|ud; Tableta de chocolate|🍫|ud; Bombones|🍬|ud; Chocolatinas|🍫; Kit Kat|🍫; Kinder|🍫; Huevo Kinder|🥚|ud; Turrón|🍬|ud; Polvorones|🍬; Mazapán|🍬;
Caramelos|🍬; Chicles|🍬; Gominolas|🍬; Regaliz|🍬; Piruletas|🍭; Chupa Chups|🍭; Golosinas|🍬; Barritas de chocolate|🍫; Barritas proteicas|💪; Bollería industrial|🧁; Pastelitos|🧁; Bizcochitos|🧁; Gofres|🧇
"""),
'congelados': ('🧊','paquete', """
Pizza congelada cuatro quesos|🍕|ud; Pizza congelada barbacoa|🍕|ud; Lasaña congelada|🍝|ud; Canelones congelados|🍝|ud; Paella congelada|🥘; Arroz tres delicias|🍚; Wok congelado|🥢; Rollitos de primavera|🥢; Gyozas|🥟; Empanadillas congeladas|🥟;
Nuggets congelados|🍗; Alitas congeladas|🍗; Hamburguesas congeladas|🍔; San Jacobos congelados|🥩; Calamares a la romana|🦑; Rabas|🦑; Anillas de calamar congeladas|🦑; Merluza congelada|🐟; Lomos de bacalao congelados|🐟; Salmón congelado|🐟; Pescado rebozado|🐟; Langostinos congelados|🦐; Mejillones congelados|🦪; Pulpo congelado|🐙; Sepia congelada|🦑; Cocktail de marisco|🦐; Surimi congelado|🦀;
Menestra congelada|🥦; Judías verdes congeladas|🫛; Brócoli congelado|🥦; Coliflor congelada|🥦; Pimientos congelados|🫑; Cebolla congelada|🧅; Ajo picado congelado|🧄; Salteado de verduras|🥕; Patatas gajo|🥔; Patatas noisette|🥔; Aros de cebolla|🧅; Fruta congelada|🍓; Hielo|🧊|paquete;
Helado de vainilla|🍨|ud; Helado de chocolate|🍨|ud; Polos|🍦; Conos de helado|🍦; Sándwich de helado|🍦; Tarta helada|🎂|ud; Masa de hojaldre congelada|🥐|ud; Croissants congelados|🥐; Churros congelados|🥖; Bollería congelada|🥐; Yogur helado|🍦|ud
"""),
'bebidas': ('🥤','botella', """
Agua con gas|💧|botella; Agua mineral 1,5 l|💧|botella; Agua mineral garrafa|💧|ud; Agua en botellín|💧|paquete; Agua saborizada|💧|botella; Soda|🥤|botella; Tónica|🥤|botella; Gaseosa|🥤|botella;
Coca-Cola|🥤|botella; Coca-Cola Zero|🥤|botella; Coca-Cola Zero Zero|🥤|botella; Coca-Cola Light|🥤|botella; Coca-Cola en lata|🥫|lata; Pepsi|🥤|botella; Pepsi Max|🥤|botella; Fanta naranja|🍊|botella; Fanta limón|🍋|botella; Sprite|🥤|botella; 7Up|🥤|botella; Kas naranja|🍊|botella; Kas limón|🍋|botella; Schweppes tónica|🥤|botella; Schweppes limón|🍋|botella; Trina|🍊|botella; Seven Up|🥤|botella;
Nestea|🧋|botella; Lipton Ice Tea|🧋|botella; Té frío|🧋|botella; Aquarius|🥤|botella; Aquarius naranja|🍊|botella; Isotónica|🥤|botella; Powerade|🥤|botella; Gatorade|🥤|botella; Monster|⚡|lata; Monster Ultra|⚡|lata; Monster Mango Loco|⚡|lata; Red Bull|⚡|lata; Red Bull sin azúcar|⚡|lata; Burn|⚡|lata; Bebida energética|⚡|lata; Mosto|🍇|botella; Horchata|🥛|botella; Granizado|🧊|ud; Limonada|🍋|botella; Ginger ale|🥤|botella; Kombucha|🍵|botella; Bitter Kas|🥤|botella; Cola Cao|🍫|bote; Nesquik|🍫|bote;
Zumo de naranja|🍊|botella; Zumo de naranja natural|🍊|botella; Zumo de piña|🍍|botella; Zumo de melocotón|🍑|botella; Zumo de manzana|🍎|botella; Zumo de tomate|🍅|botella; Zumo multifrutas|🧃|botella; Néctar|🧃|botella; Zumos pequeños|🧃|paquete; Smoothie|🥤|botella; Bebida de almendra|🥛|ud; Bebida de arroz|🥛|ud; Bebida de coco|🥥|ud; Café frío|☕|ud;
"""),
'bodega': ('🍷','botella', """
Cerveza en lata|🍺|paquete; Cerveza sin alcohol|🍺|paquete; Cerveza 0,0|🍺|paquete; Cerveza tostada|🍺|paquete; Cerveza artesana|🍺|botella; Cerveza con limón|🍋|paquete; Clara|🍺|paquete; Botellines de cerveza|🍺|paquete; Mahou|🍺|paquete; Estrella Galicia|🍺|paquete; Estrella Damm|🍺|paquete; Cruzcampo|🍺|paquete; Heineken|🍺|paquete; Alhambra|🍺|paquete; Ámbar|🍺|paquete; Sidra|🍏;
Vino blanco seco|🍾; Vino rosado|🍷; Vino Rioja|🍷; Vino Ribera del Duero|🍷; Vino Albariño|🥂; Vino Verdejo|🥂; Vino Rueda|🥂; Vino dulce|🍷; Vino de mesa|🍷; Tinto de verano|🍷; Sangría|🍷; Vermut|🍸; Jerez|🍷; Fino|🍷; Moscatel|🍷; Vino para cocinar|🍷;
Cava|🍾; Champán|🍾; Lambrusco|🍾; Ron|🥃; Ginebra|🍸; Vodka|🍸; Whisky|🥃; Brandy|🥃; Coñac|🥃; Tequila|🥃; Licor de hierbas|🥃; Orujo|🥃; Pacharán|🥃; Baileys|🥃; Licor de café|🥃; Anís|🥃; Martini|🍸; Aperol|🍹; Licores|🥃
"""),
'limpieza': ('🧽','ud', """
Detergente líquido|🧴; Detergente en polvo|🧴; Detergente en cápsulas|🧴|paquete; Suavizante|🧴; Quitamanchas|🧴; Lejía para ropa|🧴; Blanqueador|🧴; Toallitas atrapacolor|🧺|paquete; Perlas de perfume para ropa|🌸; Agua destilada|💧|botella;
Lavavajillas a mano|🧴; Pastillas lavavajillas|🧼|paquete; Detergente para lavavajillas|🧼; Abrillantador lavavajillas|🧼; Sal para lavavajillas|🧂|paquete; Limpia lavadoras|🧴;
Friegasuelos|🧴; Limpiacristales|🪟; Limpiador de baño|🚽; Limpiador de cocina|🧴; Desengrasante|🧴; Antical|🧴; Limpiador WC|🚽; Pastillas WC|🚽|paquete; Colgador WC|🚽; Desatascador|🪠; Amoniaco|🧴; Alcohol de limpieza|🧴; Vinagre de limpieza|🧴; Limpiahogar|🧴; Limpiador de vitrocerámica|🧴; Limpiahornos|🧴; Limpiador de muebles|🪑; Limpiador de acero|🧴; Limpia parquet|🧴; Toallitas de limpieza|🧻|paquete; Toallitas desinfectantes|🧻|paquete; Desinfectante|🧴;
Estropajo|🧽|paquete; Estropajo de aluminio|🧽|paquete; Esponjas|🧽|paquete; Bayetas microfibra|🧽|paquete; Gamuzas|🧽|paquete; Fregona|🧹; Recambio de fregona|🧹; Cubo de fregar|🪣; Escoba|🧹; Recogedor|🧹; Mopa|🧹; Plumero|🪶; Guantes de fregar|🧤|paquete; Bolsas de basura grandes|🗑️|paquete; Bolsas de basura con autocierre|🗑️|paquete; Bolsas de basura pequeñas|🗑️|paquete; Bolsas de basura orgánica|🗑️|paquete;
Servilletas|🧻|paquete; Papel de cocina en rollo|🧻|paquete; Rollo de papel|🧻|paquete; Insecticida|🪰; Insecticida para cucarachas|🪳; Antimosquitos|🦟; Enchufe antimosquitos|🦟; Matamoscas|🪰; Antipolillas|🦋; Raticida|🐀; Limpiacalzado|👞; Betún|👞
"""),
'hogar': ('🏠','ud', """
Ambientador|🌸; Ambientador de baño|🌸; Ambientador en spray|🌸; Ambientador eléctrico|🔌; Recambio de ambientador|🌸; Ambientador de coche|🚗; Mikado|🌸; Incienso|🪔|paquete; Velas|🕯️|paquete; Velas aromáticas|🕯️; Velas de té|🕯️|paquete; Velas de cumpleaños|🎂|paquete; Cerillas|🔥|paquete; Mechero|🔥; Pastillas de encendido|🔥|paquete; Carbón vegetal|🔥|paquete; Leña|🪵|paquete;
Pilas AA|🔋|paquete; Pilas AAA|🔋|paquete; Pilas de botón|🔋|paquete; Pila de 9V|🔋; Bombillas|💡; Bombilla LED|💡; Alargador|🔌; Ladrón de enchufes|🔌; Cinta adhesiva|📦; Pegamento|🧴; Celo|📦;
Papel film|🎞️; Papel de aluminio grande|🧻; Bolsas de congelación|🧊|paquete; Bolsas zip|🛍️|paquete; Bolsas de plástico|🛍️|paquete; Bolsa de la compra|🛍️; Tuppers|🍱|paquete; Moldes de aluminio|🍽️|paquete; Platos desechables|🍽️|paquete; Vasos desechables|🥤|paquete; Cubiertos desechables|🍴|paquete; Pajitas|🥤|paquete; Palillos|🦷|paquete; Brochetas de madera|🍢|paquete; Mantel de papel|🧻; Manteles individuales|🍽️|paquete; Servilletas de papel|🧻|paquete; Bolsas de papel|🛍️|paquete; Cápsulas de magdalena|🧁|paquete;
Filtros de café|☕|paquete; Pinzas de la ropa|🧺|paquete; Perchas|👕|paquete; Tendedero|🧺; Cuerda de tender|🧺; Bolsas para aspiradora|🧹|paquete; Globos|🎈|paquete; Decoración de fiesta|🎉; Papel de regalo|🎁; Tarjetas de felicitación|💌; Cuaderno|📓; Bolígrafos|🖊️|paquete; Rollos de cocina|🧻|paquete; Pañuelos de papel|🤧|paquete; Macetas|🪴; Tierra para plantas|🪴|paquete; Abono|🌱; Flores|💐; Planta|🪴
"""),
'higiene': ('🧴','ud', """
Gel de baño|🧴; Jabón de manos|🧼; Recambio de jabón de manos|🧼; Pastilla de jabón|🧼; Gel íntimo|🧴; Champú anticaspa|🧴; Acondicionador|🧴; Mascarilla de pelo|🧴; Tinte de pelo|💇; Laca|💇; Gomina|💇; Espuma de pelo|💇; Cera para el pelo|💇; Protector térmico|💇;
Cepillo de dientes|🪥; Cepillo eléctrico recambio|🪥|paquete; Enjuague bucal|🪥|botella; Hilo dental|🦷; Pasta para prótesis|🦷; Pastillas para prótesis|🦷|paquete; Desodorante en spray|🧴; Desodorante roll-on|🧴; Desodorante en barra|🧴; Colonia|🌸|botella; Perfume|🌸|botella;
Crema hidratante|🧴; Crema de manos|🧴; Crema facial|🧴; Body milk|🧴; Protector solar|☀️; After sun|☀️; Vaselina|🧴; Cacao de labios|💄; Desmaquillante|🧴; Toallitas desmaquillantes|🧻|paquete; Discos de algodón|⚪|paquete; Algodón|⚪|paquete; Bastoncillos|🦻|paquete; Maquillaje|💄; Pintalabios|💄; Rímel|💄; Quitaesmalte|💅; Esmalte de uñas|💅; Lima de uñas|💅; Cortaúñas|💅;
Maquinillas de afeitar|🪒|paquete; Cuchillas de afeitar|🪒|paquete; Espuma de afeitar|🪒; Gel de afeitar|🪒; Aftershave|🪒; Cera depilatoria|🪒; Bandas de cera|🪒|paquete; Crema depilatoria|🪒;
Compresas|🩸|paquete; Salvaslips|🩸|paquete; Tampones|🩸|paquete; Copa menstrual|🩸; Preservativos|🛡️|paquete; Lubricante|🧴; Test de embarazo|🧪; Pañales para adultos|🧷|paquete;
Papel higiénico húmedo|🧻|paquete; Toallitas húmedas|🧻|paquete; Pañuelos de bolsillo|🤧|paquete; Tiritas|🩹|paquete; Gasas|🩹|paquete; Esparadrapo|🩹; Agua oxigenada|🧴|botella; Alcohol 96º|🧴|botella; Betadine|🧴; Suero fisiológico|💧|paquete; Termómetro|🌡️; Paracetamol|💊|paquete; Ibuprofeno|💊|paquete; Mascarillas|😷|paquete; Gel hidroalcohólico|🧴; Lentillas|👁️|paquete; Líquido de lentillas|👁️|botella; Repelente de mosquitos|🦟; Tapones para los oídos|👂|paquete; Peine|💇; Cepillo de pelo|💇; Gomas del pelo|💇|paquete; Horquillas|💇|paquete; Esponja de baño|🧽
"""),
'bebe': ('🍼','paquete', """
Pañales|🧷; Pañales talla 1|🧷; Pañales talla 2|🧷; Pañales talla 3|🧷; Pañales talla 4|🧷; Pañales talla 5|🧷; Pañales talla 6|🧷; Pañales braguita|🧷; Pañales de agua|🧷; Toallitas para bebé|🧻; Crema del pañal|🧴|ud;
Leche de inicio|🍼|bote; Leche de continuación|🍼|bote; Leche de crecimiento|🍼|ud; Papilla de cereales|🥣|bote; Papilla de frutas|🍎|bote; Potitos|🫙; Potitos de fruta|🍎; Potitos de verdura|🥕; Potitos de carne|🍗; Bolsitas de fruta|🍐; Galletas para bebé|🍪; Yogur para bebé|🍶; Agua para bebé|💧|botella; Infusión para bebé|🍵|ud;
Champú para bebé|🧴|ud; Gel para bebé|🧴|ud; Colonia para bebé|🌸|botella; Aceite para bebé|🧴|ud; Crema para bebé|🧴|ud; Suero para bebé|💧; Biberón|🍼|ud; Tetina|🍼|ud; Chupete|👶|ud; Discos de lactancia|⚪; Baberos|👶; Cambiadores desechables|🧷; Bolsas para pañales|🗑️
"""),
'mascotas': ('🐾','paquete', """
Pienso para perro|🐕|kg; Pienso para cachorro|🐕|kg; Comida húmeda para perro|🐕|lata; Snacks para perro|🦴; Huesos para perro|🦴; Premios para perro|🦴; Bolsas para excrementos|💩; Champú para perro|🐕|ud; Juguete para perro|🎾|ud; Collar antiparasitario|🐕|ud; Pipetas antiparasitarias|💉;
Pienso para gato|🐈|kg; Comida húmeda para gato|🐈|lata; Sobres para gato|🐈; Snacks para gato|🐟; Leche para gato|🥛|ud; Arena para gato|🐈; Arena aglomerante|🐈; Malta para gatos|🐈|ud; Juguete para gato|🧶|ud;
Comida para peces|🐠|bote; Comida para pájaros|🐦; Alpiste|🐦; Comida para hámster|🐹; Comida para conejo|🐇; Heno|🌾; Viruta para roedores|🐹; Comida para tortugas|🐢|bote; Empapadores|🧻
"""),
'otros': ('📦','ud', """
Tabaco|🚬|paquete; Papel de fumar|🚬|paquete; Bolsas de hielo|🧊|paquete; Tarjeta regalo|🎁; Revista|📰; Periódico|📰; Recarga de móvil|📱; Lotería|🎟️; Cupones|🎟️
"""),
}

ALIASES = {
 'Coca-Cola': ['coca cola','cocacola','coca colas','coca','cola'], 'Coca-Cola Zero': ['coca zero','coca cola zero','cocacola zero'], 'Coca-Cola Zero Zero': ['coca zero zero'],
 'Coca-Cola Light': ['coca light'], 'Coca-Cola en lata': ['latas de coca cola','coca cola lata'],
 'Monster': ['monsters','monster energy','bebida monster'], 'Monster Ultra': ['monster blanco','monster zero'], 'Red Bull': ['redbull','red bulls'],
 'Fanta naranja': ['fanta'], 'Kas naranja': ['kas'], 'Schweppes tónica': ['schweppes'], 'Nestea': ['nestea limon'], 'Lipton Ice Tea': ['lipton','ice tea'],
 'Aquarius': ['acuarius'], 'Ambientador de baño': ['ambientador wc','ambientador para el baño'], 'Velas': ['vela'], 'Velas aromáticas': ['vela aromatica','velas perfumadas'],
 'Pilas AA': ['pilas pequeñas'], 'Pilas AAA': ['pilas muy pequeñas'], 'Pañales': ['dodot','pañal'], 'Toallitas para bebé': ['toallitas bebe'],
 'Cerveza en lata': ['latas de cerveza','birras','birra'], 'Mahou': ['mahou cinco estrellas'], 'Papel film': ['film transparente','papel transparente'],
 'Pastillas lavavajillas': ['pastillas para el lavavajillas','finish'], 'Detergente en cápsulas': ['capsulas de detergente','ariel pods'], 'Friegasuelos': ['fregasuelos'],
 'Lavavajillas a mano': ['fairy','mistol'], 'Cápsulas de café': ['nespresso','dolce gusto'], 'Cola Cao': ['colacao'], 'Nesquik': ['nesquick'],
 'Pienso para perro': ['comida de perro','comida para perro'], 'Pienso para gato': ['comida de gato','comida para gato'], 'Arena para gato': ['arena gato'],
 'Jamón york': ['jamon de york'], 'Patatas fritas de bolsa': ['patatas lays','lays','patatas de bolsa','chips'], 'Gominolas': ['chuches','chucherias'],
 'Tableta de chocolate': ['chocolate'], 'Protector solar': ['crema solar'], 'Compresas': ['compresa'], 'Tampones': ['tampax'], 'Preservativos': ['condones','durex'],
 'Bolsas de basura grandes': ['bolsas basura'], 'Ambientador eléctrico': ['air wick'], 'Mechero': ['encendedor'], 'Tiritas': ['curitas','apositos'],
 'Bebida energética': ['energetica','energy drink'], 'Burn': ['burn energy'], 'Pepsi': ['pepsi cola'], 'Sprite': ['sprite limon'], 'Yogur líquido': ['danacol'],
 'Actimel': ['actimeles'], 'Leche semidesnatada': ['leche semi'], 'Pan de molde sin corteza': ['bimbo sin corteza'], 'Queso para untar': ['philadelphia'],
 'Quesitos': ['el caserio','la vaca que rie'], 'Huevo Kinder': ['kinder sorpresa'], 'Chupa Chups': ['chupachups'], 'Papel higiénico húmedo': ['papel humedo'],
 'Insecticida': ['raid'], 'Enchufe antimosquitos': ['antimosquitos enchufe'], 'Cava': ['champagne'], 'Tinto de verano': ['tinto verano'],
}

# Alias de productos que ya existían
ALIASES.update({"Refrescos":["refresco","bebida gaseosa"],"Cerveza":["cervezas"],"Papel higiénico":["papel de váter","papel wc"],
                "Agua mineral":["agua embotellada"],"Detergente":["detergente ropa"],"Pilas":["baterías"]})


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    return " ".join("".join(ch for ch in s if unicodedata.category(ch) != "Mn").split())


def extend(ing, emoji, cats):
    """Añade categorías y productos a las estructuras de generate_seed.py (in situ)."""
    cats[:] = CATEGORIES
    for k, row in enumerate(ing):
        if row[0] in MOVE:
            ing[k] = (row[0], MOVE[row[0]]) + tuple(row[2:])
    taken = {norm(n) for n, *_ in ing} | {norm(a) for *_, aa in ing for a in aa}
    from ingredients_supermercado2 import MORE, MORE_ALIASES
    ALIASES.update(MORE_ALIASES)
    blocks = [(c, v) for c, v in CATS.items()] + [(c, v) for c, v in MORE.items()]
    added = 0
    for cat, (dem, dun, block) in blocks:
        for raw in block.replace("\n", " ").split(";"):
            raw = raw.strip()
            if not raw:
                continue
            parts = [p.strip() for p in raw.split("|")]
            name = parts[0]
            em = parts[1] if len(parts) > 1 and parts[1] else dem
            un = parts[2] if len(parts) > 2 and parts[2] else dun
            if norm(name) in taken:
                continue
            taken.add(norm(name))
            aliases = [a for a in ALIASES.get(name, []) if norm(a) not in taken]
            taken.update(norm(a) for a in aliases)
            ing.append((name, cat, un, 0, aliases))
            emoji[name] = em
            added += 1
    for k, row in enumerate(ing):
        if row[0] in ALIASES and row[2:] and len(row) == 5:
            extra = [a for a in ALIASES[row[0]] if a not in row[4] and norm(a) not in taken]
            if extra:
                taken.update(norm(a) for a in extra)
                ing[k] = row[:4] + (row[4] + extra,)
    return added

