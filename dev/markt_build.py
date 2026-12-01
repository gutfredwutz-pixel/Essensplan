"""Supermarkt-Werte für Grundlebensmittel (markt.js) aus USDA FoodData Central.
Daten: fdc.nal.usda.gov > Download Datasets > SR Legacy und Foundation (JSON), mit ux.py-Schritt zu usda.json zusammengefasst
(je Lebensmittel: description, kcal, Eiweiß 203, Fett 204, KH 205, Ballaststoffe 291, Zucker 269, gesättigte 606, Natrium 307).
Ausgabe markt.json; von Hand ausgelassen, weil deutsche Etiketten näher am BLS liegen: Porree, Grünkohl, Paprika rot, Pastinake, Thunfisch roh."""
import json
M = {
'Ananas roh':'Pineapple, raw, all varieties','Apfel roh':"Apples, raw, with skin (Includes foods for USDA's Food Distribution Program)",'Aprikose roh':'Apricots, raw','Aubergine roh':'Eggplant, raw',
'Austernpilz roh':'Mushrooms, oyster, raw','Avocado roh':'Avocados, raw, all commercial varieties','Banane roh':'Bananas, raw',
'Batate/Süßkartoffel, roh':"Sweet potato, raw, unprepared (Includes foods for USDA's Food Distribution Program)",'Birne roh':'Pears, raw','Bohne grün, roh':'Beans, snap, green, raw',
'Broccoli roh':'Broccoli, raw','Brombeere roh':'Blackberries, raw','Champignon roh':'Mushrooms, white, raw','Clementine roh':'Tangerines, (mandarin oranges), raw','Mandarine roh':'Tangerines, (mandarin oranges), raw',
'Dattel getrocknet':'Dates, deglet noor','Erbse grün, roh':'Peas, green, raw','Erdbeere roh':'Strawberries, raw','Feige roh':'Figs, raw','Garnele/Granat/Krabbe, roh':'Crustaceans, shrimp, raw',
'Grünkohl roh':'Kale, raw','Heidelbeere roh':'Blueberries, raw','Himbeere roh':'Raspberries, raw','Süßkirsche roh':'Cherries, sweet, raw','Kiwi roh':'Kiwifruit, green, raw',
'Knoblauch roh':'Garlic, raw','Kohlrabi roh':'Kohlrabi, raw','Eisbergsalat roh':'Lettuce, iceberg (includes crisphead types), raw','Mango roh':'Mangos, raw','Spinat roh':'Spinach, raw',
'Zucchini roh':'Squash, summer, zucchini, includes skin, raw','Pflaume roh':'Plums, raw','Pfirsich roh':'Peaches, yellow, raw','Nektarine roh':'Nectarines, raw',
'Weintraube roh':'Grapes, red or green (European type, such as Thompson seedless), raw','Wassermelone roh':'Watermelon, raw','Honigmelone roh':'Melons, honeydew, raw','Papaya roh':'Papayas, raw',
'Granatapfel roh':'Pomegranates, raw','Porree/Lauch, roh':'Leeks, (bulb and lower leaf-portion), raw','Spargel roh':'Asparagus, raw','Rosenkohl roh':'Brussels sprouts, raw','Weißkohl roh':'Cabbage, raw',
'Rotkohl roh':'Cabbage, red, raw','Bleichsellerie roh':'Celery, raw','Radieschen roh':'Radishes, raw','Rote Rübe/Rote Bete, roh':'Beets, raw','Pastinake roh':'Parsnips, raw','Gemüsefenchel roh':'Fennel, bulb, raw',
'Gemüsepaprika rot, roh':'Peppers, sweet, red, raw','Gemüsepaprika grün, roh':'Peppers, sweet, green, raw','Gemüsepaprika gelb, roh':'Peppers, sweet, yellow, raw','Ingwer/Ingwerwurzel, roh':'Ginger root, raw',
'Rucola roh':'Arugula, raw','Kopfsalat roh':'Lettuce, butterhead (includes boston and bibb types), raw','Shiitakepilz roh':'Mushrooms, shiitake, raw','Zuckermais Konserve, abgetropft':'Corn, sweet, yellow, canned, whole kernel, drained solids',
'Karotte/Möhre, roh':'Carrots, raw','Orange roh':'Oranges, raw, all commercial varieties','Speisezwiebel roh':'Onions, raw','Gurke roh':'Cucumber, with peel, raw','Tomate roh':'Tomatoes, red, ripe, raw, year round average',
'Hühnerei roh':'Egg, whole, raw, fresh','Kartoffel ungeschält, roh':'Potatoes, flesh and skin, raw',
'Hähnchen Brustfilet, roh':'Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw','Hähnchen Brust, ohne Haut, roh':'Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw',
'Pute Brust, ohne Haut, roh':'Turkey, retail parts, breast, meat only, raw','Schwein Hackfleisch, roh':'Pork, fresh, ground, raw','Schwein Filet/Lende, roh':'Pork, fresh, loin, tenderloin, separable lean only, raw',
'Dorsch/Kabeljau, roh':'Fish, cod, Atlantic, raw','Thunfisch roh':'Fish, tuna, fresh, yellowfin, raw','Forelle roh':'Fish, trout, rainbow, farmed, raw','Makrele roh':'Fish, mackerel, Atlantic, raw',
'Hering roh':'Fish, herring, Atlantic, raw','Lachs roh':'Fish, salmon, Atlantic, farmed, raw','Wildlachs roh':'Fish, salmon, Atlantic, wild, raw',
'Thunfisch im eigenen Saft, Konserve, abgetropft':"Fish, tuna, light, canned in water, drained solids (Includes foods for USDA's Food Distribution Program)",
'Mandel süß':'Nuts, almonds','Walnuss':'Nuts, walnuts, english','Cashewkern':'Nuts, cashew nuts, raw','Haselnuss':'Nuts, hazelnuts or filberts','Chia-Samen':'Seeds, chia seeds, dried',
'Kürbiskern':'Seeds, pumpkin and squash seed kernels, dried','Sonnenblumenkern':'Seeds, sunflower seed kernels, dried','Hafer Flocken':'Cereals, oats, regular and quick, not fortified, dry',
'Reis poliert, roh':'Rice, white, long-grain, regular, raw, unenriched','Reis unpoliert, roh':"Rice, brown, long-grain, raw (Includes foods for USDA's Food Distribution Program)",
'Teigwaren eifrei, roh':'Pasta, dry, unenriched','Quinoa weiß, roh':'Quinoa, uncooked','Linse reif':'Lentils, raw',
'Kichererbse reif, Konserve, abgetropft':'Chickpeas (garbanzo beans, bengal gram), mature seeds, canned, drained solids',
}
u={x['d']:x for x in json.load(open('usda.json')) if x['src']=='SR'}
u.update({x['d']:x for x in json.load(open('usda.json')) if x['src']=='Fo' and x['d'] not in u})
b=dict((a,v) for a,v in json.load(open('/home/user/Essensplan/bls.json')))
out={}
for bn,ud in M.items():
    if bn not in b: print('BLS fehlt',bn); continue
    x=u.get(ud)
    if not x: print('USDA fehlt',ud); continue
    p,f,c,fib,sug,sat,na=[x[k] or 0 for k in ('p','f','c','fib','sug','sat','na')]
    cav=max(0,c-fib); kc=4*p+9*f+4*cav+2*fib
    v=b[bn]; d=kc-v[0]
    flag = abs(d)>8 and abs(d)/max(v[0],1)>0.12
    print(f"{'*' if flag else ' '} {bn:45s} BLS {v[0]:6.0f} {v[1]:5.1f}P {v[2]:5.1f}F {v[3]:5.1f}C | USDA {kc:6.0f} {p:5.1f}P {f:5.1f}F {cav:5.1f}C")
    if flag: out[bn]=[round(kc),round(p,1),round(f,1),round(cav,1),round(fib,1),round(sug,1),round(sat,1),round(na*2.5/1000,2)]
json.dump(out,open('markt.json','w'),ensure_ascii=False)
print(len(out))
