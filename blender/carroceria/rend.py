import bpy,sys,os,numpy as np;sys.path.insert(0,'.')
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('cena.blend'))
from cam import *;from grid import U,F
from PIL import Image
k=sys.argv[1];s=bpy.context.scene;s.camera=blcam(k);w,h=WH[k];z=960/w;s.render.resolution_x=960;s.render.resolution_y=int(h*z);s.render.engine='CYCLES';s.cycles.samples=20;s.cycles.use_denoising=True;s.render.threads_mode='FIXED';s.render.threads=1;s.cycles.max_bounces=4;s.view_settings.view_transform='Standard'
W=bpy.data.worlds.new('w');s.world=W;W.use_nodes=True;nt=W.node_tree;bg=nt.nodes['Background'];g=nt.nodes.new('ShaderNodeTexGradient');tc=nt.nodes.new('ShaderNodeTexCoord');mp=nt.nodes.new('ShaderNodeMapping');mp.inputs['Rotation'].default_value=(0,0,-1.5708);mp.inputs['Location'].default_value=(.5,0,0);r=nt.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.3;r.color_ramp.elements[0].color=(.12,.12,.13,1);r.color_ramp.elements[1].position=.75;r.color_ramp.elements[1].color=(1,1,1,1);e=r.color_ramp.elements.new(.5);e.color=(.3,.31,.33,1)
nt.links.new(tc.outputs['Generated'],mp.inputs[0]);nt.links.new(mp.outputs[0],g.inputs[0]);nt.links.new(g.outputs[0],r.inputs[0]);nt.links.new(r.outputs[0],bg.inputs[0])
s.render.filepath=os.path.abspath(f'r{k}.png');bpy.ops.render.render(write_still=True)
a=Image.open(f'r{k}.png').convert('RGB');b=Image.open(U+F[k]).convert('RGB').resize(a.size);c=Image.new('RGB',(a.width*2,a.height));c.paste(b,(0,0));c.paste(a,(a.width,0));c.save(f'cmp{k}.png')
