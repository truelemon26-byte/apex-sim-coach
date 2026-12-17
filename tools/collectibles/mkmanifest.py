import json, hashlib, os
R='/workspace/apex-1540/resources/collectibles'
m=json.load(open('/workspace/collectibles-work/manifest.json'))
src={'collectible_funko-senna':'Meshy_AI_Ayrton_Senna_Funko_Pop_20261114_texture.zip','collectible_funko-verstappen':'Meshy_AI_Max_Verstappen_Funko_Pop_20261116_texture.zip','collectible_funko-red-driver':'Meshy_AI_Red_Racing_Driver_Funko_Pop_with_Yellow_20260619_texture.zip','collectible_funko-lauda':'Meshy_AI_Niki_Lauda_Funko_Pop_20261216_image-to-3d-texture.zip','collectible_mercedes-amg-driver':'Meshy_AI_Mercedes_Amg_Petronas_F1_Driver_20261202_texture.zip','collectible_neon-mini-racer':'Meshy_AI_Neon_Mini_Racer_20261115_texture.zip','collectible_seventies-rival':'Meshy_AI_Racer_Funko_Figure_20261202_image-to-3d-texture.zip','collectible_mercedes-black-livery':'Meshy_AI_Funko_Pop_vinyl_collectible_figure_of_20260604_texture.zip','collectible_f1-red-bull':'f1_funko_pop_model_20261217.fbx + f1_funko_pop_model_20261217_tex.zip','collectible_f1-ferrari':'ferrari_f1_funko_model_20261217.fbx + ferrari_f1_funko_model_20261217_tex.zip'}
out={'note':'Full-detail collectible figures (v1.5.40). Every source triangle kept (no decimation, no simplification, no quantisation); vertices = every source vertex plus the copies glTF needs along UV seams. EXT_meshopt_compression (FILTER, float attributes). 2048x2048 maps. Models made by Liam Gate in Meshy. Personal use only.','models':{}}
for k,v in m.items():
    f=f'{R}/{k}.glb'; b=open(f,'rb').read()
    out['models'][k+'.glb']={'source':src[k],'sourceTriangles':v['srcTris'],'sourceVertices':v['srcVerts'],'triangles':v['tris'],'vertices':v['verts'],'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest(),'textures':v['tex']}
json.dump(out,open(f'{R}/manifest.json','w'),indent=1)
print(len(out['models']))
